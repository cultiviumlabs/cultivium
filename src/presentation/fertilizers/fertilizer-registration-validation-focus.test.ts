import { describe, expect, it } from "vitest";
import { resolveFirstFertilizerValidationFocusTarget } from "./fertilizer-registration-validation-focus";

describe("resolveFirstFertilizerValidationFocusTarget", () => {
  it("prefers details fields in fixed order", () => {
    const target = resolveFirstFertilizerValidationFocusTarget(
      {
        netWeightGrams: "bad",
        name: "bad name",
      },
      {},
      [],
    );
    expect(target).toEqual({ kind: "details", field: "name" });
  });

  it("returns the first nutrient row error in row order", () => {
    const target = resolveFirstFertilizerValidationFocusTarget(
      {},
      {
        "nutrient-b": { percent: "bad" },
        "nutrient-a": { percent: "bad" },
      },
      [
        {
          nutrientId: "nutrient-a",
          nutrientName: "A",
          nutrientSymbol: "A",
          percent: "x",
          chemicalForm: "ELEMENTAL",
          lockedArchived: false,
        },
        {
          nutrientId: "nutrient-b",
          nutrientName: "B",
          nutrientSymbol: "B",
          percent: "y",
          chemicalForm: "ELEMENTAL",
          lockedArchived: false,
        },
      ],
    );
    expect(target).toEqual({
      kind: "nutrient",
      nutrientId: "nutrient-a",
      field: "percent",
    });
  });
});