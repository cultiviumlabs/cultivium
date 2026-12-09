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
          residualSumOfSquares: 0,
        },
      },
      10,
    );
    const extra = rows.find((row) => row.nutrientId === "s");
    expect(extra?.isExtra).toBe(true);
    expect(extra?.targetMg).toBeNull();
    expect(extra?.mgPerLiter).toBeCloseTo(0.5, 5);
  });
});