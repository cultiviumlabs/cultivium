import { describe, expect, it } from "vitest";
import { rehydrateFertilizer } from "./fertilizer";
import { resolveDerivedDensityGramsPerLiter } from "./derived-density-grams-per-liter";

describe("resolveDerivedDensityGramsPerLiter", () => {
  it("derives g/L from mL and net weight (normative 946 mL / 1070 g)", () => {
    const density = resolveDerivedDensityGramsPerLiter({
      physicalState: "LIQUID",
      physicalPropertiesStatus: "COMPLETE",
      packageQuantityValue: 946,
      packageQuantityUnit: "ML",
      netWeightGrams: 1070,
    });
    expect(density).toBeCloseTo(1131.078, 3);
  });

  it("returns undefined for solids", () => {
    expect(
      resolveDerivedDensityGramsPerLiter({
        physicalState: "SOLID",
        physicalPropertiesStatus: "COMPLETE",
        packageQuantityValue: 1000,
        packageQuantityUnit: "G",
        netWeightGrams: 1000,
      }),
    ).toBeUndefined();
  });

  it("returns undefined when registration is incomplete", () => {
    const needsRegistration = rehydrateFertilizer({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Legacy liquid",
      physicalState: "LIQUID",
      physicalPropertiesStatus: "NEEDS_REGISTRATION",
      isArchived: false,
      createdAt: "2026-12-07T12:00:00.000Z",
      updatedAt: "2026-12-07T12:00:00.000Z",
    });
    expect(resolveDerivedDensityGramsPerLiter(needsRegistration)).toBeUndefined();
  });
});