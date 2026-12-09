import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { filterFertilizersBySearchName } from "./program-fertilizer-picker-model";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("filterFertilizersBySearchName", () => {
  it("returns all options when search is empty", () => {
    const calcium = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const potassium = createTestFertilizer({ name: "Potassium sulfate" }, domain);
    expect(filterFertilizersBySearchName([calcium, potassium], "")).toHaveLength(2);
  });

  it("filters by fertilizer name case-insensitively", () => {
    const calcium = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const potassium = createTestFertilizer({ name: "Potassium sulfate" }, domain);
    const matches = filterFertilizersBySearchName([calcium, potassium], "POTASS");
    expect(matches).toHaveLength(1);
    expect(matches[0]?.name).toBe("Potassium sulfate");
  });

  it("returns no matches when search misses every name", () => {
    const calcium = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    expect(filterFertilizersBySearchName([calcium], "zzznomatch")).toHaveLength(0);
  });
});