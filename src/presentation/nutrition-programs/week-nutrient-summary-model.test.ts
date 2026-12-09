import { describe, expect, it } from "vitest";
import { normalizeDosageQuantityPerLiter } from "../../domain/nutrition-programs/dosage-normalization";
import {
  buildWeekNutrientSummary,
  defaultSummaryWeekId,
  formatNutrientAmountMg,
  formatNutrientAmountMgPerLiter,
  isValidReferenceVolumeDraft,
  reconcileSelectedWeekId,
  resolveReferenceVolumeForCalculation,
  selectedWeekIdAfterRemoval,
} from "./week-nutrient-summary-model";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";

const NUTRIENT_N = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const NUTRIENT_K = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NUTRIENT_FE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const NUTRIENT_B = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const LIQUID_N_SNAPSHOT = {
  physicalState: "LIQUID" as const,
  packageQuantityValue: 946,
  packageQuantityUnit: "ML" as const,
  netWeightGrams: 1070,
  compositionEntries: [
    {
      nutrientId: NUTRIENT_N,
      declaredValue: 2,
      concentrationBase: "PERCENT_MASS_MASS" as const,
      chemicalForm: "N",
      normalizedValue: 2,
      normalizedBase: "PERCENT_MASS_MASS" as const,
    },
  ],
};

function weekDetailWithDosage(
  quantity: number,
  quantityUnit: "ML" | "G",
  referenceVolume: number,
): NutritionProgramDetail {
  return {
    program: { referenceVolume },
    weeks: [
      {
        week: { id: "week-1", label: "Week 1", sortOrder: 1 },
        recipe: { id: "recipe-1", weekId: "week-1", nutrientDeliveries: [] },
        dosages: [
          {
            dosage: {
              fertilizerId: "fert-1",
              quantity,
              quantityUnit,
              recipeId: "recipe-1",
            },
            snapshot: quantityUnit === "ML" ? LIQUID_N_SNAPSHOT : {
              physicalState: "SOLID" as const,
              packageQuantityValue: 1000,
              packageQuantityUnit: "G" as const,
              netWeightGrams: 1000,
              compositionEntries: LIQUID_N_SNAPSHOT.compositionEntries,
            },
          },
        ],
      },
    ],
  } as unknown as NutritionProgramDetail;
}

describe("week-nutrient-summary-model", () => {
  it("formats mg/L for presentation", () => {
    expect(formatNutrientAmountMgPerLiter(2.263)).toBe("2.26 mg/L");
    expect(formatNutrientAmountMgPerLiter(12_450)).toBe("12,450 mg/L");
  });

  it("formats batch mg for presentation", () => {
    expect(formatNutrientAmountMg(300)).toBe("300 mg");
    expect(formatNutrientAmountMg(1_200)).toBe("1,200 mg");
    expect(formatNutrientAmountMg(12_450)).toBe("12,450 mg");
  });

  it("validates reference volume draft for batch total display", () => {
    expect(isValidReferenceVolumeDraft("10")).toBe(true);
    expect(isValidReferenceVolumeDraft("")).toBe(false);
    expect(isValidReferenceVolumeDraft("0")).toBe(false);
    expect(isValidReferenceVolumeDraft("-1")).toBe(false);
    expect(isValidReferenceVolumeDraft("abc")).toBe(false);
  });

  it("resolves reference volume from draft for live nutrient previews", () => {
    expect(resolveReferenceVolumeForCalculation("3.79", 100)).toBe(3.79);
    expect(resolveReferenceVolumeForCalculation("", 100)).toBe(100);
    expect(resolveReferenceVolumeForCalculation("0", 100)).toBe(100);
  });

  it("normalizes spreadsheet mL per liter of batch from reference volume", () => {
    const rate = normalizeDosageQuantityPerLiter(1, "ML", 3.79, "L");
    expect(rate.amountPerLiter).toBeCloseTo(0.2638522427440633, 10);
    expect(rate.rateUnit).toBe("ML_PER_L");
  });

  it("divides batch delivery by reference volume so dilution lowers mg/L", () => {
    const detail = weekDetailWithDosage(1, "ML", 1);
    const nutrients = [{ id: NUTRIENT_N, symbol: "N", category: "macronutriente" } as never];

    const at1L = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 1);
    const at10L = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 10);

    expect(at1L[0]?.amountMgPerLiter).toBeCloseTo(22.62, 1);
    expect(at10L[0]?.amountMgPerLiter).toBeCloseTo(2.262, 1);
    expect(at1L[0]?.amountMgPerLiter).toBeCloseTo((at10L[0]?.amountMgPerLiter ?? 0) * 10, 1);
  });

  it("exposes batch mg consistent with concentration times reference volume", () => {
    const detail = weekDetailWithDosage(1, "ML", 10);
    const nutrients = [{ id: NUTRIENT_N, symbol: "N", category: "macronutriente" } as never];
    const lines = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 10);
    const line = lines[0]!;

    expect(line.amountMgInBatch).toBeCloseTo((line.amountMgPerLiter ?? 0) * 10, 5);
  });

  it("keeps batch total stable when reference volume changes at fixed per-batch dosage", () => {
    const detail = weekDetailWithDosage(100, "G", 100);
    const nutrients = [{ id: NUTRIENT_N, symbol: "N", category: "macronutriente" } as never];

    const at100L = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 100);
    const at50L = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 50);

    expect(at100L[0]?.amountMgInBatch).toBeCloseTo(at50L[0]?.amountMgInBatch ?? 0, 5);
    expect(at100L[0]?.amountMgPerLiter).toBeCloseTo((at50L[0]?.amountMgPerLiter ?? 0) / 2, 5);
  });

  it("updates concentration and batch total when dosage draft changes", () => {
    const detail = weekDetailWithDosage(0, "G", 100);
    const solidSnapshot = detail.weeks[0]!.dosages[0]!.snapshot;
    (detail.weeks[0]!.dosages[0] as { snapshot: typeof solidSnapshot }).snapshot = {
      ...solidSnapshot,
      physicalState: "SOLID",
      packageQuantityValue: 1000,
      packageQuantityUnit: "G",
      netWeightGrams: 1000,
      compositionEntries: [
        {
          nutrientId: NUTRIENT_N,
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
          normalizedValue: 10,
          normalizedBase: "PERCENT_MASS_MASS",
        },
      ],
    };
    const nutrients = [{ id: NUTRIENT_N, symbol: "N", category: "macronutriente" } as never];

    const before = buildWeekNutrientSummary(detail, "week-1", {}, nutrients, 100);
    const after = buildWeekNutrientSummary(detail, "week-1", { "fert-1:recipe-1": "100" }, nutrients, 100);

    expect(before[0]?.amountMgPerLiter).toBe(0);
    expect(before[0]?.amountMgInBatch).toBe(0);
    expect(after[0]?.amountMgPerLiter).toBe(100);
    expect(after[0]?.amountMgInBatch).toBe(10_000);
    expect(after[0]?.amountMgInBatch).toBeCloseTo((after[0]?.amountMgPerLiter ?? 0) * 100, 5);
  });

  it("uses cell drafts before commit", () => {
    const detail = weekDetailWithDosage(0, "G", 100);
    const solidSnapshot = detail.weeks[0]!.dosages[0]!.snapshot;
    (detail.weeks[0]!.dosages[0] as { snapshot: typeof solidSnapshot }).snapshot = {
      ...solidSnapshot,
      physicalState: "SOLID",
      packageQuantityValue: 1000,
      packageQuantityUnit: "G",
      netWeightGrams: 1000,
      compositionEntries: [
        {
          nutrientId: NUTRIENT_N,
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
          normalizedValue: 10,
          normalizedBase: "PERCENT_MASS_MASS",
        },
      ],
    };

    const lines = buildWeekNutrientSummary(detail, "week-1", { "fert-1:recipe-1": "100" }, [
      {
        id: NUTRIENT_N,
        symbol: "N",
        category: "macronutriente",
      } as never,
    ]);

    expect(lines[0]?.amountMgPerLiter).toBe(100);
  });

  it("sorts N, P, K, Ca, Mg first then remaining symbols alphabetically", () => {
    const detail = {
      program: { referenceVolume: 100 },
      weeks: [
        {
          week: { id: "week-1", label: "Week 1", sortOrder: 1 },
          recipe: { id: "recipe-1", weekId: "week-1", nutrientDeliveries: [] },
          dosages: [
            {
              dosage: {
                fertilizerId: "fert-1",
                quantity: 0,
                quantityUnit: "G" as const,
                recipeId: "recipe-1",
              },
              snapshot: {
                physicalState: "SOLID",
                packageQuantityValue: 1000,
                packageQuantityUnit: "G",
                netWeightGrams: 1000,
                compositionEntries: [
                  {
                    nutrientId: NUTRIENT_FE,
                    declaredValue: 1,
                    concentrationBase: "PERCENT_MASS_MASS",
                    chemicalForm: "ELEMENTAL",
                    normalizedValue: 1,
                    normalizedBase: "PERCENT_MASS_MASS",
                  },
                  {
                    nutrientId: NUTRIENT_K,
                    declaredValue: 1,
                    concentrationBase: "PERCENT_MASS_MASS",
                    chemicalForm: "K",
                    normalizedValue: 1,
                    normalizedBase: "PERCENT_MASS_MASS",
                  },
                  {
                    nutrientId: NUTRIENT_B,
                    declaredValue: 1,
                    concentrationBase: "PERCENT_MASS_MASS",
                    chemicalForm: "B",
                    normalizedValue: 1,
                    normalizedBase: "PERCENT_MASS_MASS",
                  },
                ],
              },
            },
          ],
        },
      ],
    } as unknown as NutritionProgramDetail;

    const lines = buildWeekNutrientSummary(detail, "week-1", {}, [
      { id: NUTRIENT_K, symbol: "K" } as never,
      { id: NUTRIENT_FE, symbol: "Fe" } as never,
      { id: NUTRIENT_B, symbol: "B" } as never,
    ]);

    expect(lines.map((line) => line.symbol)).toEqual(["K", "B", "Fe"]);
  });

  it("defaults summary week to lowest sortOrder", () => {
    const detail = {
      program: { referenceVolume: 100 },
      weeks: [
        { week: { id: "w2", label: "Week 2", sortOrder: 2 }, recipe: { id: "r2" }, dosages: [] },
        { week: { id: "w1", label: "Week 1", sortOrder: 1 }, recipe: { id: "r1" }, dosages: [] },
      ],
    } as unknown as NutritionProgramDetail;

    expect(defaultSummaryWeekId(detail)).toBe("w1");
  });

  it("reconciles selected week after reload", () => {
    const detail = {
      program: { referenceVolume: 100 },
      weeks: [
        { week: { id: "w1", label: "Week 1", sortOrder: 1 }, recipe: { id: "r1" }, dosages: [] },
        { week: { id: "w2", label: "Week 2", sortOrder: 2 }, recipe: { id: "r2" }, dosages: [] },
      ],
    } as unknown as NutritionProgramDetail;

    expect(reconcileSelectedWeekId("w2", detail)).toBe("w2");
    expect(reconcileSelectedWeekId("missing", detail)).toBe("w1");
    expect(reconcileSelectedWeekId(null, detail)).toBe("w1");
  });

  it("picks nearest remaining week when selected week is removed", () => {
    const detail = {
      program: { referenceVolume: 100 },
      weeks: [
        { week: { id: "w1", label: "Week 1", sortOrder: 1 }, recipe: { id: "r1" }, dosages: [] },
        { week: { id: "w2", label: "Week 2", sortOrder: 2 }, recipe: { id: "r2" }, dosages: [] },
        { week: { id: "w3", label: "Week 3", sortOrder: 3 }, recipe: { id: "r3" }, dosages: [] },
      ],
    } as unknown as NutritionProgramDetail;

    expect(selectedWeekIdAfterRemoval(detail, "w2", "w2")).toBe("w3");
    expect(selectedWeekIdAfterRemoval(detail, "w3", "w3")).toBe("w2");
    expect(selectedWeekIdAfterRemoval(detail, "w2", "w1")).toBe("w1");
  });

  it("clears selection when the final week is removed", () => {
    const detail = {
      program: { referenceVolume: 100 },
      weeks: [
        { week: { id: "w1", label: "Week 1", sortOrder: 1 }, recipe: { id: "r1" }, dosages: [] },
      ],
    } as unknown as NutritionProgramDetail;

    expect(selectedWeekIdAfterRemoval(detail, "w1", "w1")).toBeNull();
    expect(reconcileSelectedWeekId("w1", { ...detail, weeks: [] } as NutritionProgramDetail)).toBeNull();
  });
});