import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";
import { buildDosageSnapshot } from "../dosage-snapshots/build-dosage-snapshot";
import { cloneDosageSnapshotForProgramDuplication } from "../dosage-snapshots/clone-dosage-snapshot";
import { resolveDosageSnapshotDependencies } from "../dosage-snapshots/dosage-snapshot";
import { createDosage } from "./dosage";
import { nextDosageSortOrderInRecipe } from "./dosage-sort-order";
import { normalizeDosageQuantityPerLiter } from "./dosage-normalization";
import { duplicateNutritionProgramTree } from "./duplicate-nutrition-program";
import {
  createNutritionProgram,
  updateNutritionProgramFertilizerDisplayOrder,
} from "./nutrition-program";
import { createRecipe } from "./recipe";
import { assertUniqueRecipePerWeek } from "./recipe";
import { createWeek, assertUniqueSortOrderInProgram } from "./week";
import { NUMERIC_TOLERANCE } from "../shared/numeric-policy";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T15:00:00.000Z"),
};

describe("nutrition program P1 model", () => {
  it("allows a program without weeks at domain level", () => {
    const program = createNutritionProgram({ name: "Empty plan" }, domain);
    expect(program.name).toBe("Empty plan");
    expect(program.referenceVolume).toBe(100);
  });

  it("persists fertilizer display order ids on create and update", () => {
    const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const program = createNutritionProgram({ name: "Ordered", fertilizerDisplayOrderIds: [b, a] }, domain);
    expect(program.fertilizerDisplayOrderIds).toEqual([b, a]);
    const updated = updateNutritionProgramFertilizerDisplayOrder(program, [a, b], domain);
    expect(updated.fertilizerDisplayOrderIds).toEqual([a, b]);
  });

  it("computes next dosage sort order within a recipe", () => {
    const recipeId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const first = createDosage({
      recipeId,
      fertilizerId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      activeSnapshotId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      quantity: 0,
      quantityUnit: "G",
      sortOrder: 1,
    });
    const third = createDosage({
      recipeId,
      fertilizerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      activeSnapshotId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      quantity: 0,
      quantityUnit: "G",
      sortOrder: 5,
    });
    expect(nextDosageSortOrderInRecipe([])).toBe(1);
    expect(nextDosageSortOrderInRecipe([first])).toBe(2);
    expect(nextDosageSortOrderInRecipe([first, third])).toBe(6);
  });

  it("enforces unique week sortOrder within a program", () => {
    const program = createNutritionProgram({ name: "Plan" }, domain);
    const first = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
    createWeek({ programId: program.id, sortOrder: 2, label: "Week 2" }, domain);
    expect(() =>
      assertUniqueSortOrderInProgram(program.id, 1, [first, createWeek({ programId: program.id, sortOrder: 3, label: "Week 3" }, domain)], first.id),
    ).not.toThrow();
    expect(() => assertUniqueSortOrderInProgram(program.id, 1, [first])).toThrow();
  });

  it("enforces one recipe per week", () => {
    const week = createWeek(
      { programId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", sortOrder: 1, label: "Week 1" },
      domain,
    );
    const existing = createRecipe({ weekId: week.id }, domain);
    const duplicate = createRecipe({ weekId: week.id }, domain);
    expect(() => assertUniqueRecipePerWeek(week.id, [existing, duplicate])).toThrow();
  });

  it("allows an empty recipe without dosages", () => {
    const week = createWeek(
      { programId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", sortOrder: 1, label: "Week 1" },
      domain,
    );
    expect(createRecipe({ weekId: week.id }, domain).weekId).toBe(week.id);
  });

  it("allows multiple dosages of the same fertilizer in one recipe", () => {
    const fertilizerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const recipeId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const first = createDosage(
      {
        recipeId,
        fertilizerId,
        activeSnapshotId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        quantity: 1,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const second = createDosage(
      {
        recipeId,
        fertilizerId,
        activeSnapshotId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        quantity: 2,
        quantityUnit: "G",
        sortOrder: 2,
      },
      domain,
    );
    expect(first.fertilizerId).toBe(second.fertilizerId);
    expect(first.id).not.toBe(second.id);
    expect(first.activeSnapshotId).not.toBe(second.activeSnapshotId);
  });
});

describe("dosage normalization per liter", () => {
  it("computes g/L and mL/L without altering stored inputs", () => {
    const grams = normalizeDosageQuantityPerLiter(10, "G", 100, "L");
    expect(grams.rateUnit).toBe("G_PER_L");
    expect(grams.amountPerLiter).toBe(0.1);

    const milliliters = normalizeDosageQuantityPerLiter(5, "ML", 10, "L");
    expect(milliliters.rateUnit).toBe("ML_PER_L");
    expect(milliliters.amountPerLiter).toBe(0.5);
  });

  it("keeps IEEE-754 dosage normalization stable within numeric tolerance", () => {
    const result = normalizeDosageQuantityPerLiter(1, "G", 3, "L");
    expect(Math.abs(result.amountPerLiter - 1 / 3)).toBeLessThan(NUMERIC_TOLERANCE);
  });

  it("rejects invalid reference volume", () => {
    expect(() => normalizeDosageQuantityPerLiter(10, "G", 0, "L")).toThrow();
    expect(() => normalizeDosageQuantityPerLiter(10, "G", 10, "GAL")).toThrow();
  });
});

describe("duplicate nutrition program tree", () => {
  it("clones program structure and snapshots with new ids", () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        nutrientSymbol: "Ca",
        declaredValue: 19,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "ELEMENTAL",
      },
      domain,
    );
    const sourceProgram = createNutritionProgram({ name: "Source" }, domain);
    const week = createWeek({ programId: sourceProgram.id, sortOrder: 1, label: "Week 1" }, domain);
    const recipe = createRecipe({ weekId: week.id }, domain);
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 8,
        quantityUnit: "G",
        referenceVolume: sourceProgram.referenceVolume,
        referenceVolumeUnit: sourceProgram.referenceVolumeUnit,
      },
      resolveDosageSnapshotDependencies(domain),
    );
    const dosage = createDosage(
      {
        recipeId: recipe.id,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 8,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );

    const sourceWithOrder = {
      ...sourceProgram,
      fertilizerDisplayOrderIds: ["ffffffff-ffff-4fff-8fff-ffffffffffff"],
    };
    const duplicated = duplicateNutritionProgramTree(
      {
        sourceProgram: sourceWithOrder,
        newProgramName: "Copy",
        weeks: [{ week, recipe, dosages: [{ dosage, snapshot }] }],
      },
      resolveDosageSnapshotDependencies(domain),
    );

    expect(duplicated.program.fertilizerDisplayOrderIds).toEqual(
      sourceWithOrder.fertilizerDisplayOrderIds,
    );
    expect(duplicated.program.id).not.toBe(sourceProgram.id);
    expect(duplicated.weeks[0]?.id).not.toBe(week.id);
    expect(duplicated.recipes[0]?.id).not.toBe(recipe.id);
    expect(duplicated.dosages[0]?.id).not.toBe(dosage.id);
    expect(duplicated.snapshots[0]?.id).not.toBe(snapshot.id);
    expect(duplicated.snapshots[0]?.snapshotOrigin).toBe("PROGRAM_DUPLICATION");
    expect(duplicated.dosages[0]?.activeSnapshotId).toBe(duplicated.snapshots[0]?.id);
    expect(cloneDosageSnapshotForProgramDuplication(snapshot, domain).snapshotOrigin).toBe(
      "PROGRAM_DUPLICATION",
    );
  });
});