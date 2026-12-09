import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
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
import { createNutritionProgramUseCase } from "./create-nutrition-program";
import { duplicateNutritionProgramUseCase } from "./duplicate-nutrition-program";
import { addDosageUseCase } from "../dosages/add-dosage";
import { getNutritionProgramDetailUseCase } from "./get-nutrition-program-detail";
import type { NutritionProgramDetailContext } from "./use-case-deps";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

async function buildProgramContext(): Promise<{
  context: NutritionProgramDetailContext;
  programId: string;
  recipeId: string;
  fertilizerId: string;
  originalSnapshotId: string;
}> {
  const fertilizer = createTestFertilizer({ name: "MAP" }, domain);
  const fertilizerRepository = new InMemoryFertilizerRepository({ initial: [fertilizer] });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  await compositionRepository.insert(
    createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        nutrientSymbol: "P",
        declaredValue: 11,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      domain,
    ),
  );

  const context: NutritionProgramDetailContext = {
    programRepository: new InMemoryNutritionProgramRepository(),
    weekRepository: new InMemoryWeekRepository(),
    recipeRepository: new InMemoryRecipeRepository(),
    dosageRepository: new InMemoryDosageRepository(),
    snapshotRepository: new InMemoryDosageSnapshotRepository(),
    fertilizerRepository,
    compositionRepository,
    priceRepository: new InMemoryFertilizerPriceRepository(),
    snapshotDomain: resolveDosageSnapshotDependencies(domain),
    domain,
  };

  const program = await createNutritionProgramUseCase({ name: "Original" }, context);
  const detail = await getNutritionProgramDetailUseCase(program.id, context);
  const recipeId = detail.weeks[0]?.recipe.id;
  if (recipeId === undefined) {
    throw new Error("Expected a seeded recipe.");
  }

  const created = await addDosageUseCase(
    {
      recipeId,
      fertilizerId: fertilizer.id,
      quantity: 4,
      quantityUnit: "G",
      sortOrder: 1,
    },
    {
      dosageRepository: context.dosageRepository,
      snapshotRepository: context.snapshotRepository,
      recipeRepository: context.recipeRepository,
      weekRepository: context.weekRepository,
      programRepository: context.programRepository,
      fertilizerRepository: context.fertilizerRepository,
      compositionRepository: context.compositionRepository,
      priceRepository: context.priceRepository,
      snapshotDomain: context.snapshotDomain,
    },
  );

  return {
    context,
    programId: program.id,
    recipeId,
    fertilizerId: fertilizer.id,
    originalSnapshotId: created.snapshot.id,
  };
}

describe("duplicateNutritionProgramUseCase", () => {
  it("persists a cloned tree with PROGRAM_DUPLICATION snapshots", async () => {
    const { context, programId, originalSnapshotId } = await buildProgramContext();

    const copy = await duplicateNutritionProgramUseCase(programId, "Copy", context);
    expect(copy.id).not.toBe(programId);

    const copyDetail = await getNutritionProgramDetailUseCase(copy.id, context);
    const copiedDosage = copyDetail.weeks[0]?.dosages[0];
    expect(copiedDosage?.snapshot.snapshotOrigin).toBe("PROGRAM_DUPLICATION");
    expect(copiedDosage?.snapshot.id).not.toBe(originalSnapshotId);
    expect(
      await context.snapshotRepository.findById(originalSnapshotId),
    ).toBeDefined();
  });
});