import { describe, expect, it } from "vitest";
import type { NutrientCompositionFormRow } from "./new-fertilizer-form-model";
import {
  isPrimaryMacronutrientSymbol,
  splitNutrientCompositionRows,
  sumValidNutrientPercents,
} from "./fertilizer-registration-nutrient-groups";

function row(symbol: string, percent = "", id = symbol): NutrientCompositionFormRow {
  return {
    nutrientId: id,
    nutrientName: symbol,
    nutrientSymbol: symbol,
    percent,
    chemicalForm: "ELEMENTAL",
    lockedArchived: false,
  };
}

describe("fertilizerRegistrationNutrientGroups", () => {
  it("identifies primary macronutrient symbols", () => {
    expect(isPrimaryMacronutrientSymbol("N")).toBe(true);
    expect(isPrimaryMacronutrientSymbol("Fe")).toBe(false);
  });

  it("splits rows without changing order within each group", () => {
    const rows = [
      row("N", "", "1"),
      row("Fe", "", "2"),
      row("P", "", "3"),
      row("Zn", "", "4"),
    ];
    const { primaryNutrientRows, secondaryNutrientRows } = splitNutrientCompositionRows(rows);
    expect(primaryNutrientRows.map((item) => item.nutrientSymbol)).toEqual(["N", "P"]);
    expect(secondaryNutrientRows.map((item) => item.nutrientSymbol)).toEqual(["Fe", "Zn"]);
  });

  it("sums only valid percentages between zero and one hundred", () => {
    const total = sumValidNutrientPercents([
      row("N", "10"),
      row("P", "bad"),
      row("K", "0"),
      row("Ca", "150"),
      row("Mg", "5.5"),
    ]);
    expect(total).toBeCloseTo(15.5);
  });
});