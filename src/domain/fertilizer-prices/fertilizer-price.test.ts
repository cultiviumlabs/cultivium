import { describe, expect, it } from "vitest";
import { deriveUnitPriceAmount } from "../dosage-snapshots/unit-price-from-package";
import { NUMERIC_TOLERANCE } from "../shared/numeric-policy";
import { DomainError } from "../shared/domain-error";
import { FertilizerPriceErrorCode } from "./fertilizer-price-error-codes";
import {
  createFertilizerPrice,
  resolveVigentePriceOnDate,
  type FertilizerPrice,
} from "./fertilizer-price";
import { toFertilizerPriceAvailability } from "./fertilizer-price-availability";

const FERTILIZER_ID = "00000000-0000-4000-8000-000000000001";

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function sequentialClock(startIso = "2026-12-07T12:00:00.000Z"): () => Date {
  let current = Date.parse(startIso);
  return () => {
    const date = new Date(current);
    current += 1000;
    return date;
  };
}

function basePriceInput() {
  return {
    fertilizerId: FERTILIZER_ID,
    monetaryAmount: 50,
    currencyCode: "BRL",
    packageContent: 1,
    packageContentUnit: "L" as const,
    effectiveDate: "2026-12-07",
  };
}

describe("fertilizer price domain", () => {
  it("creates a valid price record with normalized currency", () => {
    const price = createFertilizerPrice(
      { ...basePriceInput(), currencyCode: "brl" },
      { createId: sequentialUuid(), now: sequentialClock() },
    );

    expect(price.currencyCode).toBe("BRL");
    expect(price.monetaryAmount).toBe(50);
    expect(price.packageContentUnit).toBe("L");
  });

  it("rejects zero monetary amount", () => {
    expect(() =>
      createFertilizerPrice({ ...basePriceInput(), monetaryAmount: 0 }),
    ).toThrow(DomainError);
    try {
      createFertilizerPrice({ ...basePriceInput(), monetaryAmount: 0 });
    } catch (error) {
      expect(error).toMatchObject({ code: FertilizerPriceErrorCode.MONETARY_AMOUNT_INVALID });
    }
  });

  it("resolves vigente price as the latest effective date not after the query date", () => {
    const deps = { createId: sequentialUuid(), now: sequentialClock() };
    const older = createFertilizerPrice(
      { ...basePriceInput(), monetaryAmount: 50, effectiveDate: "2026-01-01" },
      deps,
    );
    const newer = createFertilizerPrice(
      { ...basePriceInput(), monetaryAmount: 60, effectiveDate: "2026-06-01" },
      deps,
    );
    const prices: FertilizerPrice[] = [older, newer];

    expect(resolveVigentePriceOnDate(prices, FERTILIZER_ID, "2026-03-01")?.monetaryAmount).toBe(50);
    expect(resolveVigentePriceOnDate(prices, FERTILIZER_ID, "2026-12-07")?.monetaryAmount).toBe(60);
  });

  it("breaks ties on the same effective date by createdAt", () => {
    const deps = { createId: sequentialUuid(), now: sequentialClock() };
    const first = createFertilizerPrice(
      { ...basePriceInput(), monetaryAmount: 50, effectiveDate: "2026-06-01" },
      deps,
    );
    const second = createFertilizerPrice(
      { ...basePriceInput(), monetaryAmount: 55, effectiveDate: "2026-06-01" },
      deps,
    );

    const resolved = resolveVigentePriceOnDate([first, second], FERTILIZER_ID, "2026-12-07");
    expect(resolved?.monetaryAmount).toBe(55);
  });

  it("keeps derived unit price on IEEE-754 path without presentation rounding", () => {
    const price = createFertilizerPrice(
      { ...basePriceInput(), monetaryAmount: 10, packageContent: 300, packageContentUnit: "G" },
      { createId: sequentialUuid(), now: sequentialClock() },
    );
    const unitPrice = deriveUnitPriceAmount("G", {
      status: "PRESENT",
      monetaryAmount: price.monetaryAmount,
      currencyCode: price.currencyCode,
      packageContent: price.packageContent,
      packageContentUnit: price.packageContentUnit,
      effectiveDate: price.effectiveDate,
    });
    expect(Math.abs(unitPrice! - price.monetaryAmount / price.packageContent)).toBeLessThan(
      NUMERIC_TOLERANCE,
    );
  });

  it("represents absent price explicitly without using zero", () => {
    expect(toFertilizerPriceAvailability(undefined)).toEqual({ status: "ABSENT" });
    const price = createFertilizerPrice(basePriceInput(), {
      createId: sequentialUuid(),
      now: sequentialClock(),
    });
    expect(toFertilizerPriceAvailability(price)).toEqual({ status: "PRESENT", price });
  });
});