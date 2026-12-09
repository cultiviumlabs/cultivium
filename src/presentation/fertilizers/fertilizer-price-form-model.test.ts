import { describe, expect, it } from "vitest";
import {
  defaultPricePackageContentUnit,
  emptyFertilizerPriceFormState,
} from "./fertilizer-price-form-model";

describe("emptyFertilizerPriceFormState", () => {
  it("defaults solids to kilogram package units", () => {
    expect(defaultPricePackageContentUnit("SOLID")).toBe("KG");
    expect(emptyFertilizerPriceFormState("SOLID").packageContentUnit).toBe("KG");
    expect(emptyFertilizerPriceFormState().packageContentUnit).toBe("KG");
  });

  it("defaults liquids to liter package units", () => {
    expect(defaultPricePackageContentUnit("LIQUID")).toBe("L");
    expect(emptyFertilizerPriceFormState("LIQUID").packageContentUnit).toBe("L");
  });
});
