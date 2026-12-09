import { describe, expect, it } from "vitest";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import {
  ARCHIVE_FILTER_ACTIVE,
  ARCHIVE_FILTER_ALL,
  ARCHIVE_FILTER_ARCHIVED,
  filterFertilizers,
  resolveFertilizersEmptyState,
} from "./fertilizer-list-model";

function makeFertilizer(
  overrides: Partial<Fertilizer> & Pick<Fertilizer, "id" | "name">,
): Fertilizer {
  return {
    physicalState: "SOLID",
    physicalPropertiesStatus: "COMPLETE",
    packageQuantityValue: 1000,
    packageQuantityUnit: "G",
    netWeightGrams: 1000,
    isArchived: false,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const fertilizers: readonly Fertilizer[] = [
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Calcium Nitrate",
    description: "Water-soluble source of calcium and nitrogen",
    physicalState: "LIQUID",
    packageQuantityValue: 1000,
    packageQuantityUnit: "ML",
    netWeightGrams: 1600,
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000002",
    name: "Potassium Sulfate",
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Old Blend",
    isArchived: true,
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000004",
    name: "Fósforo Líquido",
  }),
];

describe("filterFertilizers", () => {
  it("defaults to active fertilizers in the filter model", () => {
    const names = filterFertilizers(fertilizers, "", ARCHIVE_FILTER_ACTIVE).map((item) => item.name);
    expect(names).toEqual(["Calcium Nitrate", "Fósforo Líquido", "Potassium Sulfate"]);
    expect(names).not.toContain("Old Blend");
  });

  it("filters archived fertilizers only", () => {
    const names = filterFertilizers(fertilizers, "", ARCHIVE_FILTER_ARCHIVED).map((item) => item.name);
    expect(names).toEqual(["Old Blend"]);
  });

  it("shows all fertilizers when the archive filter is all", () => {
    expect(filterFertilizers(fertilizers, "", ARCHIVE_FILTER_ALL)).toHaveLength(4);
  });

  it("matches names without accents or letter case", () => {
    expect(filterFertilizers(fertilizers, "FOSFORO", ARCHIVE_FILTER_ALL).map((item) => item.name)).toEqual([
      "Fósforo Líquido",
    ]);
  });
});

describe("resolveFertilizersEmptyState", () => {
  it("identifies an empty registry", () => {
    expect(resolveFertilizersEmptyState([], [], "", ARCHIVE_FILTER_ACTIVE)).toBe("not_registered");
  });

  it("identifies search without matches", () => {
    expect(resolveFertilizersEmptyState(fertilizers, [], "missing", ARCHIVE_FILTER_ALL)).toBe(
      "no_search_results",
    );
  });

  it("identifies an active filter without matches", () => {
    const archivedOnly = fertilizers.filter((item) => item.isArchived);
    expect(resolveFertilizersEmptyState(archivedOnly, [], "", ARCHIVE_FILTER_ACTIVE)).toBe(
      "no_active_filter",
    );
  });
});