import { describe, expect, it } from "vitest";
import { P_FROM_P2O5_FACTOR } from "../fertilizer-compositions";
import type { SnapshotCompositionEntry } from "../dosage-snapshots/snapshot-composition-entry";
import { aggregateRecipeNutrientDeliveries } from "./compute-recipe-nutrient-delivery";
import type { DosageNutrientDeliveryInput } from "./compute-recipe-nutrient-delivery";

const NUTRIENT_N = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const NUTRIENT_P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function entry(
  partial: Pick<SnapshotCompositionEntry, "nutrientId" | "normalizedValue" | "normalizedBase"> &
    Partial<SnapshotCompositionEntry>,
): SnapshotCompositionEntry {
  return {
    declaredValue: partial.normalizedValue,
    concentrationBase: partial.normalizedBase,
    chemicalForm: "N",
    ...partial,
  };
}

function liquidPhysics(ml: number, netWeightGrams: number): Pick<
  DosageNutrientDeliveryInput,
  "physicalState" | "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams"
> {
  return {
    physicalState: "LIQUID",
    packageQuantityValue: ml,
    packageQuantityUnit: "ML",
    netWeightGrams,
  };
}

function solidPhysics(grams: number): Pick<
  DosageNutrientDeliveryInput,
  "physicalState" | "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams"
> {
  return {
    physicalState: "SOLID",
    packageQuantityValue: grams,
    packageQuantityUnit: "G",
    netWeightGrams: grams,
  };
}

describe("aggregateRecipeNutrientDeliveries", () => {
  it("computes % m/m solid fertilizer totals in mg for the reference batch", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 100,
        quantityUnit: "G",
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 10, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
        ...solidPhysics(1000),
      },
    ]);
    expect(result.unavailableNutrientIds).toEqual([]);
    expect(result.deliveries).toEqual([{ nutrientId: NUTRIENT_N, amountMg: 10_000 }]);
  });

  it("converts mg/L composition with liquid dosing and derived density", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 1000,
        quantityUnit: "ML",
        ...liquidPhysics(1000, 1200),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 2.5, normalizedBase: "G_PER_L" }),
        ],
      },
    ]);
    expect(result.unavailableNutrientIds).toEqual([]);
    expect(result.deliveries[0]?.amountMg).toBeCloseTo(2500, 5);
  });

  it("converts MG_PER_L composition with liquid dosing", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 1000,
        quantityUnit: "ML",
        ...liquidPhysics(1000, 1000),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 150, normalizedBase: "MG_PER_L" }),
        ],
      },
    ]);
    expect(result.deliveries[0]?.amountMg).toBeCloseTo(150, 5);
  });

  it("uses P₂O₅-normalized snapshot values as elemental P", () => {
    const normalizedP = 10 * P_FROM_P2O5_FACTOR;
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 50,
        quantityUnit: "G",
        ...solidPhysics(1000),
        compositionEntries: [
          entry({
            nutrientId: NUTRIENT_P,
            normalizedValue: normalizedP,
            normalizedBase: "PERCENT_MASS_MASS",
            chemicalForm: "P2O5",
          }),
        ],
      },
    ]);
    const line = result.deliveries.find((item) => item.nutrientId === NUTRIENT_P);
    expect(line?.amountMg).toBeCloseTo(50 * (normalizedP / 100) * 1000, 5);
  });

  it("marks nutrients unavailable when liquid dosage lacks package physics", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 500,
        quantityUnit: "ML",
        physicalState: "LIQUID",
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 15, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
      } as unknown as DosageNutrientDeliveryInput,
    ]);
    expect(result.deliveries).toEqual([]);
    expect(result.unavailableNutrientIds).toContain(NUTRIENT_N);
  });

  it("normative liquid N: 2% m/m, 946 mL, 1070 g package → 226.22 mg N per 10 mL dose", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 10,
        quantityUnit: "ML",
        ...liquidPhysics(946, 1070),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 2, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
      },
    ]);
    expect(result.unavailableNutrientIds).toEqual([]);
    expect(result.deliveries[0]?.amountMg).toBeCloseTo(226.22, 2);
  });

  it("normative solid N: 2% m/m, 5 g dose → 100 mg N", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 5,
        quantityUnit: "G",
        ...solidPhysics(1000),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 2, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
      },
    ]);
    expect(result.deliveries[0]?.amountMg).toBeCloseTo(100, 5);
  });

  it("sums contributions from multiple dosages", () => {
    const result = aggregateRecipeNutrientDeliveries(100, [
      {
        quantity: 50,
        quantityUnit: "G",
        ...solidPhysics(1000),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 10, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
      },
      {
        quantity: 50,
        quantityUnit: "G",
        ...solidPhysics(1000),
        compositionEntries: [
          entry({ nutrientId: NUTRIENT_N, normalizedValue: 5, normalizedBase: "PERCENT_MASS_MASS" }),
        ],
      },
    ]);
    expect(result.deliveries[0]?.amountMg).toBeCloseTo(7500, 5);
  });
});