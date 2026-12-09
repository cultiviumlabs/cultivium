import { describe, expect, it } from "vitest";
import { buildWizardNutrientComparisonRows } from "./wizard-comparison-model";

describe("buildWizardNutrientComparisonRows", () => {
  it("marks nutrients outside the reference target set as extra", () => {
    const rows = buildWizardNutrientComparisonRows(
      {
        weekId: "w1",
        weekLabel: "Week 1",
        sortOrder: 1,
        scaledTargetMgByNutrientId: { n: 100 },
        result: {
          kind: "success",
          path: "nnls",
          doses: [],
          fittedMgByNutrientId: new Map([
            ["n", 100],
            ["s", 5],
          ]),
          unsuppliedTargetNutrientIds: [],
          residualSumOfSquares: 0,
        },
      },
      10,
    );
    const extra = rows.find((row) => row.nutrientId === "s");
    expect(extra?.isExtra).toBe(true);
    expect(extra?.targetMg).toBeNull();
    expect(extra?.mgPerLiter).toBeCloseTo(0.5, 5);
    expect(extra?.isUnsupplied).toBe(false);
  });

  it("marks zero-supply reference targets as unsupplied", () => {
    const rows = buildWizardNutrientComparisonRows(
      {
        weekId: "w1",
        weekLabel: "Week 1",
        sortOrder: 1,
        scaledTargetMgByNutrientId: { n: 100, p: 50 },
        result: {
          kind: "success",
          path: "nnls",
          doses: [],
          fittedMgByNutrientId: new Map([["n", 80]]),
          unsuppliedTargetNutrientIds: ["p"],
          residualSumOfSquares: 400,
        },
      },
      10,
    );
    const unsupplied = rows.find((row) => row.nutrientId === "p");
    expect(unsupplied?.isUnsupplied).toBe(true);
    expect(unsupplied?.calculatedMg).toBe(0);
    expect(unsupplied?.targetMg).toBe(50);
  });
});