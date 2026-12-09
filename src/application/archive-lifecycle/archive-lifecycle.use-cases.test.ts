import { describe, expect, it } from "vitest";
import { createNutrient } from "../../domain/nutrients/nutrient";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { ApplicationError } from "../shared/application-error";
import { addFertilizerCompositionUseCase } from "../fertilizer-compositions/add-fertilizer-composition";
import { FertilizerCompositionApplicationErrorCode } from "../fertilizer-compositions/fertilizer-composition-errors";
import { reviseDosageApplicationUseCase } from "../dosages/revise-dosage-application";
import { archiveFertilizerUseCase } from "../fertilizers/archive-fertilizer";
import { updateFertilizerUseCase } from "../fertilizers/update-fertilizer";
import { unarchiveFertilizerUseCase } from "../fertilizers/unarchive-fertilizer";
import { archiveNutrientUseCase } from "../nutrients/archive-nutrient";
import { deleteNutrientUseCase } from "../nutrients/delete-nutrient";
import { NutrientApplicationErrorCode } from "../nutrients/nutrient-errors";
import {
  createNutrientReferenceCheckerFromCompositions,
} from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import type { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { addFertilizerToProgramUseCase } from "../nutrition-programs/add-fertilizer-to-program";
import { createNutritionProgramUseCase } from "../nutrition-programs/create-nutrition-program";
import { getNutritionProgramDetailUseCase } from "../nutrition-programs/get-nutrition-program-detail";
import { NutritionProgramApplicationErrorCode } from "../nutrition-programs/nutrition-program-errors";
import { buildProgramDetailTestContext } from "../nutrition-programs/program-detail-test-context";

describe("fertilizer rename and snapshots", () => {
  it("keeps captured fertilizer name on existing dosage snapshots after rename", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Rename check" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);

    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    const snapshotId = detail.weeks[0]?.dosages[0]?.snapshot.id;
    expect(detail.weeks[0]?.dosages[0]?.snapshot.fertilizerName).toBe("MAP");

    await updateFertilizerUseCase(
      fertilizer.id,
      { name: "Monoammonium phosphate" },
      { repository: context.fertilizerRepository, domain: context.domain },
    );

    const afterRename = await context.snapshotRepository.findById(snapshotId!);
    expect(afterRename?.fertilizerName).toBe("MAP");
    expect((await context.fertilizerRepository.findById(fertilizer.id))?.name).toBe(
      "Monoammonium phosphate",
    );
  });
});

describe("fertilizer archive in nutrition programs", () => {
  it("preserves existing dosages and snapshots but blocks new lines until restored", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Season plan" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);

    const beforeArchive = await getNutritionProgramDetailUseCase(program.id, context);
    const snapshotId = beforeArchive.weeks[0]?.dosages[0]?.snapshot.id;
    expect(snapshotId).toBeDefined();

    await archiveFertilizerUseCase(fertilizer.id, {
      repository: context.fertilizerRepository,
      domain: context.domain,
    });

    const afterArchive = await getNutritionProgramDetailUseCase(program.id, context);
    expect(afterArchive.weeks[0]?.dosages[0]?.snapshot.id).toBe(snapshotId);

    const dosageId = afterArchive.weeks[0]?.dosages[0]?.dosage.id;
    if (dosageId === undefined) {
      throw new Error("Expected dosage.");
    }
    const revised = await reviseDosageApplicationUseCase(
      dosageId,
      { quantity: 1 },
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
    expect(revised.dosage.quantity).toBe(1);

    await expect(addFertilizerToProgramUseCase(program.id, fertilizer.id, context)).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.FERTILIZER_ARCHIVED,
    } satisfies Partial<ApplicationError>);

    await unarchiveFertilizerUseCase(fertilizer.id, {
      repository: context.fertilizerRepository,
      domain: context.domain,
    });
    const anotherProgram = await createNutritionProgramUseCase({ name: "Other plan" }, context);
    await expect(addFertilizerToProgramUseCase(anotherProgram.id, fertilizer.id, context)).resolves.toBeDefined();
  });
});

describe("delete reference integrity", () => {
  it("blocks nutrient delete when referenced by dosage snapshot composition entries", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Snapshot holder" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);

    const phosphorusEntry = (await context.compositionRepository.findByFertilizerId(fertilizer.id))[0];
    if (phosphorusEntry === undefined) {
      throw new Error("Expected phosphorus composition.");
    }

    const nutrientRepository = new InMemoryNutrientRepository({
      initial: [
        {
          id: phosphorusEntry.nutrientId,
          name: "Fósforo",
          symbol: "P",
          category: "macronutriente",
          atomicMass: 30.973761998,
          isArchived: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      referenceChecker: createNutrientReferenceCheckerFromCompositions(
        context.compositionRepository as InMemoryFertilizerCompositionRepository,
      ),
    });

    await expect(
      deleteNutrientUseCase(phosphorusEntry.nutrientId, {
        repository: nutrientRepository,
        domain: context.domain,
      }),
    ).rejects.toMatchObject({
      code: NutrientApplicationErrorCode.IN_USE,
    } satisfies Partial<ApplicationError>);
  });
});

describe("nutrient archive in compositions", () => {
  it("blocks new composition declarations referencing archived nutrients", async () => {
    const { context, secondFertilizer } = await buildProgramDetailTestContext();
    const nutrient = createNutrient(
      {
        name: "Molybdenum",
        symbol: "Mo",
        category: "micronutriente",
      },
      [],
      context.domain,
    );
    const nutrientRepository = new InMemoryNutrientRepository({ initial: [nutrient] });
    await archiveNutrientUseCase(nutrient.id, {
      repository: nutrientRepository,
      domain: context.domain,
    });

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: secondFertilizer.id,
          nutrientId: nutrient.id,
          declaredValue: 0.1,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "ELEMENTAL",
        },
        {
          compositionRepository: context.compositionRepository,
          fertilizerRepository: context.fertilizerRepository,
          nutrientRepository,
          domain: context.domain,
        },
      ),
    ).rejects.toMatchObject({
      code: FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
    } satisfies Partial<ApplicationError>);
  });
});