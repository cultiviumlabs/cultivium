import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../domain/nutrition-programs/recipe";
import { createWeek } from "../../domain/nutrition-programs/week";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { ApplicationError } from "../shared/application-error";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { validateBackupEnvelopeFromText } from "./validate-backup-envelope";

describe("validateBackupEnvelopeFromText", () => {
  it("rejects unknown root properties", () => {
    expect(() =>
      validateBackupEnvelopeFromText(
        JSON.stringify({
          nutrients: [],
          fertilizers: [],
          fertilizerCompositions: [],
          fertilizerPrices: [],
          nutritionPrograms: [],
          weeks: [],
          recipes: [],
          dosages: [],
          dosageSnapshots: [],
          version: 1,
        }),
      ),
    ).toThrowError(ApplicationError);

    try {
      validateBackupEnvelopeFromText("{}");
    } catch (error) {
      expect(error).toBeInstanceOf(ApplicationError);
      expect((error as ApplicationError).code).toBe(LocalBackupApplicationErrorCode.INVALID_ENVELOPE);
    }
  });

  it("accepts orphan dosageSnapshots not referenced by any dosage", () => {
    const domain = resolveDosageSnapshotDependencies({
      createId: (() => {
        let n = 1;
        return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
      })(),
      now: () => new Date("2026-12-07T20:00:00.000Z"),
    });
    const fertilizer = createTestFertilizer({ name: "Orphan carrier" }, domain);
    const nutrientId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId,
        nutrientSymbol: "N",
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );
    const program = createNutritionProgram({ name: "Program" }, domain);
    const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
    const recipe = createRecipe({ weekId: week.id }, domain);
    const activeSnapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 2,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
      domain,
    );
    const orphanSnapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_REVISION",
        quantity: 3,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe.id,
        fertilizerId: fertilizer.id,
        activeSnapshotId: activeSnapshot.id,
        quantity: 2,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );

    const envelope = {
      nutrients: [
        {
          id: nutrientId,
          name: "Nitrogen",
          symbol: "N",
          category: "macronutriente",
          atomicMass: 14.007,
          description: null,
          isArchived: false,
          createdAt: domain.now().toISOString(),
          updatedAt: domain.now().toISOString(),
        },
      ],
      fertilizers: [
        {
          id: fertilizer.id,
          name: fertilizer.name,
          description: fertilizer.description,
          isArchived: fertilizer.isArchived,
          createdAt: fertilizer.createdAt,
          updatedAt: fertilizer.updatedAt,
        },
      ],
      fertilizerCompositions: [composition],
      fertilizerPrices: [],
      nutritionPrograms: [program],
      weeks: [
        {
          id: week.id,
          nutritionProgramId: program.id,
          sortOrder: week.sortOrder,
          label: week.label,
        },
      ],
      recipes: [recipe],
      dosages: [
        {
          ...dosage,
          referenceVolume: program.referenceVolume,
          referenceVolumeUnit: program.referenceVolumeUnit,
        },
      ],
      dosageSnapshots: [activeSnapshot, orphanSnapshot],
    };

    const validated = validateBackupEnvelopeFromText(JSON.stringify(envelope));
    expect(validated.dosageSnapshots).toHaveLength(2);
    expect(validated.dosages[0]?.activeSnapshotId).toBe(activeSnapshot.id);
  });

  it("repairs missing fertilizers from dosageSnapshots before referential checks", () => {
    const domain = resolveDosageSnapshotDependencies({
      createId: (() => {
        let n = 2;
        return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
      })(),
      now: () => new Date("2026-12-07T20:00:00.000Z"),
    });
    const fertilizer = createTestFertilizer({ name: "Gone from backup fertilizers" }, domain);
    const nutrientId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId,
        nutrientSymbol: "N",
        declaredValue: 8,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );
    const program = createNutritionProgram({ name: "Repair test" }, domain);
    const orphanSnapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_REVISION",
        quantity: 1,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
      domain,
    );

    const envelope = {
      nutrients: [
        {
          id: nutrientId,
          name: "Nitrogen",
          symbol: "N",
          category: "macronutriente",
          atomicMass: 14.007,
          description: null,
          isArchived: false,
          createdAt: domain.now().toISOString(),
          updatedAt: domain.now().toISOString(),
        },
      ],
      fertilizers: [],
      fertilizerCompositions: [],
      fertilizerPrices: [],
      nutritionPrograms: [],
      weeks: [],
      recipes: [],
      dosages: [],
      dosageSnapshots: [orphanSnapshot],
    };

    const validated = validateBackupEnvelopeFromText(JSON.stringify(envelope));
    expect(validated.fertilizers).toHaveLength(1);
    expect(validated.fertilizers[0]?.id).toBe(fertilizer.id);
    expect(validated.fertilizers[0]?.name).toBe(fertilizer.name);
    expect(validated.fertilizers[0]?.isArchived).toBe(true);
  });

  it("remaps missing fertilizer ids to an existing fertilizer with the same name", () => {
    const domain = resolveDosageSnapshotDependencies({
      createId: (() => {
        let n = 10;
        return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
      })(),
      now: () => new Date("2026-12-07T20:00:00.000Z"),
    });
    const keptFertilizer = createTestFertilizer({ name: "Shared label" }, domain);
    const deletedFertilizer = {
      ...createTestFertilizer({ name: "Shared label" }, domain),
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    };
    const nutrientId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const composition = createFertilizerComposition(
      {
        fertilizerId: deletedFertilizer.id,
        nutrientId,
        nutrientSymbol: "N",
        declaredValue: 4,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );
    const program = createNutritionProgram({ name: "Remap test" }, domain);
    const orphanSnapshot = buildDosageSnapshot(
      {
        fertilizer: deletedFertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_REVISION",
        quantity: 1,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
      domain,
    );

    const envelope = {
      nutrients: [
        {
          id: nutrientId,
          name: "Nitrogen",
          symbol: "N",
          category: "macronutriente",
          atomicMass: 14.007,
          description: null,
          isArchived: false,
          createdAt: domain.now().toISOString(),
          updatedAt: domain.now().toISOString(),
        },
      ],
      fertilizers: [
        {
          id: keptFertilizer.id,
          name: keptFertilizer.name,
          description: keptFertilizer.description,
          isArchived: keptFertilizer.isArchived,
          createdAt: keptFertilizer.createdAt,
          updatedAt: keptFertilizer.updatedAt,
        },
      ],
      fertilizerCompositions: [],
      fertilizerPrices: [],
      nutritionPrograms: [],
      weeks: [],
      recipes: [],
      dosages: [],
      dosageSnapshots: [orphanSnapshot],
    };

    const validated = validateBackupEnvelopeFromText(JSON.stringify(envelope));
    expect(validated.fertilizers).toHaveLength(1);
    expect(validated.dosageSnapshots[0]?.fertilizerId).toBe(keptFertilizer.id);
  });
});