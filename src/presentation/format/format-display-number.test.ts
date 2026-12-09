import { describe, expect, it } from "vitest";
import {
  formatDisplayCurrency,
  formatDosageQuantity,
} from "./format-display-number";

describe("formatDisplayCurrency", () => {
  it("uses exactly two fraction digits", () => {
    expect(formatDisplayCurrency(10)).toBe("10.00");
    expect(formatDisplayCurrency(5.5)).toBe("5.50");
    expect(formatDisplayCurrency(12.3456)).toBe("12.35");
  });
});

describe("formatDosageQuantity", () => {
  it("shows no decimals for integers and one decimal when needed", () => {
    expect(formatDosageQuantity(10)).toBe("10");
    expect(formatDosageQuantity(10.0)).toBe("10");
    expect(formatDosageQuantity(5.5)).toBe("5.5");
    expect(formatDosageQuantity(0)).toBe("0");
  });
});