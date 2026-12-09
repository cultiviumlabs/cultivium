import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../domain/nutrition-programs/recipe";
import { createWeek } from "../../domain/nutrition-programs/week";
import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryRecipeRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { buildRecipeDeliveryRecords } from "./recompute-recipe-nutrient-deliveries";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("buildRecipeDeliveryRecords", () => {
  it("matches domain aggregation for fixture recipe", async () => {
    const program = createNutritionProgram({ name: "Plan" }, domain);
    const week = createWeek({ programId: program.id, label: "Week 1", sortOrder: 1 }, domain);
    const recipe = createRecipe({ weekId: week.id }, domain);
    const fertilizer = createTestFertilizer({ name: "Fert" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        nutrientSymbol: "N",
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 100,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe.id,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 100,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );

    const dosageRepository = new InMemoryDosageRepository();
    const snapshotRepository = new InMemoryDosageSnapshotRepository();
    await dosageRepository.insert(dosage);
    await snapshotRepository.insert(snapshot);

    const deliveries = await buildRecipeDeliveryRecords(program.referenceVolume, recipe.id, {
      dosageRepository,
      snapshotRepository,
    });

    expect(deliveries).toEqual([
      { nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", amountMg: 10_000 },
    ]);
  });
});