import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createNutrientSeed } from "../../domain/nutrients/seed";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../domain/nutrition-programs/recipe";
import { createWeek } from "../../domain/nutrition-programs/week";
import { ApplicationError } from "../shared/application-error";
import { createEmptyBackupEnvelope, type CultiviumBackupEnvelope } from "./backup-envelope";
import { assertPersistedEnvelopeIntegrity } from "./validate-backup-envelope";

const domainDeps = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T12:00:00.000Z"),
};

function buildMinimalPersistedEnvelope(): CultiviumBackupEnvelope {
  const snapshotDomain = resolveDosageSnapshotDependencies(domainDeps);
  const seedNutrients = createNutrientSeed(domainDeps);
  const nutrient = seedNutrients[0];
  if (nutrient === undefined) {
    throw new Error("Expected nutrient seed");
  }
  const fertilizer = createTestFertilizer({ name: "Integrity blend" }, domainDeps);
  const composition = createFertilizerComposition(
    {
      fertilizerId: fertilizer.id,
      nutrientId: nutrient.id,
      nutrientSymbol: nutrient.symbol,
      declaredValue: 8,
      concentrationBase: "PERCENT_MASS_MASS",
      chemicalForm: "N",
    },
    domainDeps,
  );
  const program = createNutritionProgram({ name: "Integrity program" }, domainDeps);
  const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domainDeps);
  const recipe = createRecipe({ weekId: week.id }, domainDeps);
  const snapshot = buildDosageSnapshot(
    {
      fertilizer,
      compositions: [composition],
      snapshotOrigin: "USER_CREATION",
      quantity: 2,
      quantityUnit: "G",
      referenceVolume: program.referenceVolume,
      referenceVolumeUnit: program.referenceVolumeUnit,
    },
    snapshotDomain,
  );
  const dosage = createDosage(
    {
      recipeId: recipe.id,
      fertilizerId: fertilizer.id,
      activeSnapshotId: snapshot.id,
      quantity: 2,
      quantityUnit: "G",
      sortOrder: 1,
    },
    domainDeps,
  );

  return {
    nutrients: [nutrient],
    fertilizers: [fertilizer],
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
    dosageSnapshots: [snapshot],
  };
}

describe("assertPersistedEnvelopeIntegrity", () => {
  it("accepts an empty persisted envelope", () => {
    expect(() => assertPersistedEnvelopeIntegrity(createEmptyBackupEnvelope())).not.toThrow();
  });

  it("accepts a coherent persisted envelope", () => {
    expect(() => assertPersistedEnvelopeIntegrity(buildMinimalPersistedEnvelope())).not.toThrow();
  });

  it("rejects duplicate ids within a collection", () => {
    const envelope = buildMinimalPersistedEnvelope();
    const duplicateNutrient = { ...envelope.nutrients[0]! };
    expect(() =>
      assertPersistedEnvelopeIntegrity({
        ...envelope,
        nutrients: [...envelope.nutrients, duplicateNutrient],
      }),
    ).toThrow(ApplicationError);
  });

  it("rejects broken foreign keys", () => {
    const envelope = buildMinimalPersistedEnvelope();
    const dosage = envelope.dosages[0]!;
    expect(() =>
      assertPersistedEnvelopeIntegrity({
        ...envelope,
        dosages: [
          {
            ...dosage,
            activeSnapshotId: "00000000-0000-4000-8000-000000009999",
          },
        ],
      }),
    ).toThrow(ApplicationError);
  });
});