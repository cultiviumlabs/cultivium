import { describe, expect, it } from "vitest";
import { NUMERIC_TOLERANCE, numbersAreClose } from "../shared/numeric-policy";
import { deriveUnitPriceAmount } from "./unit-price-from-package";

describe("deriveUnitPriceAmount", () => {
  it("derives unit price without intermediate rounding (IEEE-754)", () => {
    const unitPrice = deriveUnitPriceAmount("G", {
      status: "PRESENT",
      monetaryAmount: 10,
      currencyCode: "USD",
      packageContent: 300,
      packageContentUnit: "G",
      effectiveDate: "2026-12-07",
    });

    expect(unitPrice).toBeDefined();
    expect(numbersAreClose(unitPrice!, 10 / 300)).toBe(true);
    expect(Math.abs(unitPrice! - 10 / 300)).toBeLessThan(NUMERIC_TOLERANCE);
  });

  it("converts package content to the dosage quantity unit before dividing", () => {
    const unitPrice = deriveUnitPriceAmount("G", {
      status: "PRESENT",
      monetaryAmount: 50,
      currencyCode: "BRL",
      packageContent: 1,
      packageContentUnit: "KG",
      effectiveDate: "2026-12-07",
    });

    expect(numbersAreClose(unitPrice!, 0.05)).toBe(true);
  });

  it("converts liquid mass package price to milliliters using package physics", () => {
    const unitPrice = deriveUnitPriceAmount(
      "ML",
      {
        status: "PRESENT",
        monetaryAmount: 22.4,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "KG",
        effectiveDate: "2026-12-07",
      },
      {
        physicalState: "LIQUID",
        physicalPropertiesStatus: "COMPLETE",
        packageQuantityValue: 1000,
        packageQuantityUnit: "ML",
        netWeightGrams: 1120,
      },
    );

    expect(unitPrice).toBeDefined();
    expect(numbersAreClose(unitPrice!, 22.4 / (1000 / 1.12))).toBe(true);
  });
});