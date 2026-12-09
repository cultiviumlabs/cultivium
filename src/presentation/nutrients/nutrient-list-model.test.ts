import { describe, expect, it } from "vitest";
import type { Nutrient } from "../../domain/nutrients";
import {
  filterNutrients,
  normalizeForSearch,
} from "./nutrient-list-model";

function makeNutrient(
  overrides: Partial<Nutrient> & Pick<Nutrient, "id" | "name" | "symbol">,
): Nutrient {
  return {
    category: "macronutriente",
    atomicMass: 14.007,
    isArchived: false,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const nutrients: readonly Nutrient[] = [
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Nitrogen",
    symbol: "N",
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000002",
    name: "Phosphorus",
    symbol: "P",
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Fósforo",
    symbol: "Xx",
    category: "micronutriente",
    atomicMass: 1,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000004",
    name: "Silicon Dioxide",
    symbol: "Si",
    category: "benéfico",
    atomicMass: 28.085,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000005",
    name: "Iron",
    symbol: "Fe",
    category: "micronutriente",
    atomicMass: 55.845,
  }),
];

function namesOf(query: string): string[] {
  return filterNutrients(nutrients, query, "all").map((item) => item.name);
}

describe("normalizeForSearch", () => {
  it("decomposes Unicode, strips diacritics, lowercases, and collapses spaces", () => {
    expect(normalizeForSearch("  Fósforo  ")).toBe("fosforo");
    expect(normalizeForSearch("NITROGEN")).toBe("nitrogen");
    expect(normalizeForSearch("silicon   dioxide")).toBe("silicon dioxide");
  });
});

describe("filterNutrients search", () => {
  it("matches names without regard to letter case", () => {
    expect(namesOf("nItRoGeN")).toEqual(["Nitrogen"]);
  });

  it("matches stored accented names from an accent-free query", () => {
    expect(namesOf("fosforo")).toEqual(["Fósforo"]);
    expect(namesOf("Fosforo")).not.toContain("Phosphorus");
  });

  it("matches by stored name", () => {
    expect(namesOf("Nitrogen")).toEqual(["Nitrogen"]);
  });

  it("matches by chemical symbol without regard to case", () => {
    expect(namesOf("fe")).toEqual(["Iron"]);
    expect(namesOf("FE")).toEqual(["Iron"]);
  });

  it("collapses consecutive spaces in the query before matching", () => {
    expect(namesOf("  Nitrogen  ")).toEqual(["Nitrogen"]);
    expect(namesOf("silicon   dioxide")).toEqual(["Silicon Dioxide"]);
  });
});
