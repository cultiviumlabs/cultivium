import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../domain/nutrition-programs/recipe";
import { createWeek } from "../../domain/nutrition-programs/week";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryFertilizerPriceRepository,
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { ApplicationError } from "../shared/application-error";
import { archiveFertilizerUseCase } from "../fertilizers/archive-fertilizer";
import { addDosageUseCase } from "./add-dosage";
import { DosageApplicationErrorCode } from "./dosage-errors";
import { replaceDosageFertilizerUseCase } from "./replace-dosage-fertilizer";
import { reviseDosageApplicationUseCase } from "./revise-dosage-application";
import type { DosageUseCaseContext } from "./use-case-deps";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

async function buildContext(): Promise<{
  context: DosageUseCaseContext;
  recipeId: string;
  fertilizerId: string;
}> {
  const fertilizer = createTestFertilizer({ name: "NPK blend" }, domain);
  const fertilizerRepository = new InMemoryFertilizerRepository({ initial: [fertilizer] });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  await compositionRepository.insert(
    createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        nutrientSymbol: "N",
        declaredValue: 15,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    ),
  );

  const program = createNutritionProgram({ name: "Test program" }, domain);
  const programRepository = new InMemoryNutritionProgramRepository();
  await programRepository.insert(program);

  const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
  const weekRepository = new InMemoryWeekRepository();
  await weekRepository.insert(week);

  const recipe = createRecipe({ weekId: week.id }, domain);
  const recipeRepository = new InMemoryRecipeRepository();
  await recipeRepository.insert(recipe);

  const context: DosageUseCaseContext = {
    dosageRepository: new InMemoryDosageRepository(),
    snapshotRepository: new InMemoryDosageSnapshotRepository(),
    recipeRepository,
    weekRepository,
    programRepository,
    fertilizerRepository,
    compositionRepository,
    priceRepository: new InMemoryFertilizerPriceRepository(),
    snapshotDomain: resolveDosageSnapshotDependencies(domain),
  };

  return { context, recipeId: recipe.id, fertilizerId: fertilizer.id };
}

describe("dosage use cases", () => {
  it("adds a dosage with USER_CREATION snapshot using program reference volume", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    const result = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 5,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );

    expect(result.snapshot.snapshotOrigin).toBe("USER_CREATION");
    expect(result.snapshot.applicationCapture.referenceVolume).toBe(100);
    expect(await context.dosageRepository.findById(result.dosage.id)).toBeDefined();
  });

  it("revises application with USER_REVISION snapshot", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    const created = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 5,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );

    const revised = await reviseDosageApplicationUseCase(
      created.dosage.id,
      { quantity: 7 },
      context,
    );

    expect(revised.snapshot.snapshotOrigin).toBe("USER_REVISION");
    expect(revised.dosage.activeSnapshotId).not.toBe(created.dosage.activeSnapshotId);
    expect(revised.dosage.quantity).toBe(7);
  });

  it("replaces fertilizer with FERTILIZER_REPLACEMENT snapshot", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    const replacement = createTestFertilizer({ name: "Replacement blend" }, domain);
    await context.fertilizerRepository.insert(replacement);
    await context.compositionRepository.insert(
      createFertilizerComposition(
        {
          fertilizerId: replacement.id,
          nutrientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          nutrientSymbol: "K",
          declaredValue: 20,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "K",
        },
        domain,
      ),
    );

    const created = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 5,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );

    const replaced = await replaceDosageFertilizerUseCase(created.dosage.id, replacement.id, context);

    expect(replaced.snapshot.snapshotOrigin).toBe("FERTILIZER_REPLACEMENT");
    expect(replaced.dosage.fertilizerId).toBe(replacement.id);
    expect(replaced.dosage.activeSnapshotId).not.toBe(created.dosage.activeSnapshotId);
    expect(await context.snapshotRepository.findById(created.snapshot.id)).toBeDefined();
  });

  it("rejects new dosages when fertilizer has no composition", async () => {
    const { context, recipeId } = await buildContext();
    const bare = createTestFertilizer({ name: "Empty blend" }, domain);
    await context.fertilizerRepository.insert(bare);

    await expect(
      addDosageUseCase(
        {
          recipeId,
          fertilizerId: bare.id,
          quantity: 1,
          quantityUnit: "G",
          sortOrder: 1,
        },
        context,
      ),
    ).rejects.toMatchObject({
      code: DosageApplicationErrorCode.COMPOSITION_REQUIRED,
    } satisfies Partial<ApplicationError>);
    expect(await context.dosageRepository.listByRecipe(recipeId)).toHaveLength(0);
  });

  it("rejects new dosages for archived fertilizers", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    await archiveFertilizerUseCase(fertilizerId, {
      repository: context.fertilizerRepository,
      domain,
    });

    await expect(
      addDosageUseCase(
        {
          recipeId,
          fertilizerId,
          quantity: 1,
          quantityUnit: "G",
          sortOrder: 1,
        },
        context,
      ),
    ).rejects.toMatchObject({
      code: DosageApplicationErrorCode.FERTILIZER_ARCHIVED,
    } satisfies Partial<ApplicationError>);
  });

  it("allows multiple dosages for the same fertilizer in one recipe", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    const first = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 1,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );
    const second = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 3,
        quantityUnit: "G",
        sortOrder: 2,
      },
      context,
    );

    expect(second.dosage.id).not.toBe(first.dosage.id);
    expect(second.snapshot.id).not.toBe(first.snapshot.id);
    expect(await context.dosageRepository.listByRecipe(recipeId)).toHaveLength(2);
  });

  it("allows zero quantity dosages", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    const result = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );
    expect(result.dosage.quantity).toBe(0);
  });

  it("captures unit price on zero quantity when a vigente price exists", async () => {
    const { context, recipeId, fertilizerId } = await buildContext();
    await context.priceRepository.insert(
      createFertilizerPrice(
        {
          fertilizerId,
          monetaryAmount: 50,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "KG",
          effectiveDate: "2026-12-07",
        },
        domain,
      ),
    );

    const result = await addDosageUseCase(
      {
        recipeId,
        fertilizerId,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      context,
    );

    expect(result.dosage.quantity).toBe(0);
    expect(result.snapshot.priceCapture.status).toBe("PRESENT");
    expect(result.snapshot.applicationCapture.unitPriceAmount).toBeCloseTo(0.05);
  });
});