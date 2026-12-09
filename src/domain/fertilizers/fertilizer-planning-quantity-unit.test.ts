import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "./fertilizer-test-fixtures";
import { resolveFertilizerPlanningQuantityUnit } from "./fertilizer-planning-quantity-unit";

const domain = {
  createId: () => "00000000-0000-4000-8000-000000000001",
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("resolveFertilizerPlanningQuantityUnit", () => {
  it("uses grams for solid fertilizers", () => {
    const fertilizer = createTestFertilizer({ name: "Solid mix" }, domain);
    expect(resolveFertilizerPlanningQuantityUnit(fertilizer)).toBe("G");
  });

  it("uses milliliters for liquid fertilizers", () => {
    const fertilizer = createTestFertilizer({ name: "Liquid mix", physicalState: "LIQUID" }, domain);
    expect(resolveFertilizerPlanningQuantityUnit(fertilizer)).toBe("ML");
  });
});