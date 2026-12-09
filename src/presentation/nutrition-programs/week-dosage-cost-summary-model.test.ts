import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import { buildWeekDosageCostSummary } from "./week-dosage-cost-summary-model";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T12:00:00.000Z"),
};

function pricedSnapshot(fertilizer: ReturnType<typeof createTestFertilizer>, price: number) {
  const composition = createFertilizerComposition(
    {
      fertilizerId: fertilizer.id,
      nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      nutrientSymbol: "N",
      declaredValue: 10,
      concentrationBase: "PERCENT_MASS_MASS",
      chemicalForm: "N",
    },
    domain,
  );
  const catalogPrice = createFertilizerPrice(
    {
      fertilizerId: fertilizer.id,
      monetaryAmount: price,
      currencyCode: "BRL",
      packageContent: 1,
      packageContentUnit: "KG",
      effectiveDate: "2026-12-07",
    },
    domain,
  );
  return buildDosageSnapshot(
    {
      fertilizer,
      compositions: [composition],
      snapshotOrigin: "USER_CREATION",
      quantity: 100,
      quantityUnit: "G",
      referenceVolume: 100,
      referenceVolumeUnit: "L",
      vigentePrice: catalogPrice,
    },
    domain,
  );
}

function detailWithWeekDosages(
  entries: readonly {
    readonly fertilizer: ReturnType<typeof createTestFertilizer>;
    readonly quantity: number;
    readonly withPrice: boolean;
    readonly currencyCode?: string;
  }[],
): NutritionProgramDetail {
  const dosages = entries.map((entry, index) => {
    let snapshot = pricedSnapshot(entry.fertilizer, 50);
    if (!entry.withPrice) {
      const composition = createFertilizerComposition(
        {
          fertilizerId: entry.fertilizer.id,
          nutrientId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          nutrientSymbol: "N",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      );
      snapshot = buildDosageSnapshot(
        {
          fertilizer: entry.fertilizer,
          compositions: [composition],
          snapshotOrigin: "USER_CREATION",
          quantity: entry.quantity,
          quantityUnit: "G",
          referenceVolume: 100,
          referenceVolumeUnit: "L",
        },
        domain,
      );
    }
    if (entry.currencyCode !== undefined && entry.withPrice) {
      const composition = createFertilizerComposition(
        {
          fertilizerId: entry.fertilizer.id,
          nutrientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          nutrientSymbol: "P",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
        domain,
      );
      const catalogPrice = createFertilizerPrice(
        {
          fertilizerId: entry.fertilizer.id,
          monetaryAmount: 50,
          currencyCode: entry.currencyCode,
          packageContent: 1,
          packageContentUnit: "KG",
          effectiveDate: "2026-12-07",
        },
        domain,
      );
      snapshot = buildDosageSnapshot(
        {
          fertilizer: entry.fertilizer,
          compositions: [composition],
          snapshotOrigin: "USER_CREATION",
          quantity: entry.quantity,
          quantityUnit: "G",
          referenceVolume: 100,
          referenceVolumeUnit: "L",
          vigentePrice: catalogPrice,
        },
        domain,
      );
    }
    return {
      dosage: {
        fertilizerId: entry.fertilizer.id,
        quantity: entry.quantity,
        quantityUnit: "G" as const,
        recipeId: "recipe-1",
      },
      snapshot,
    };
  });

  return {
    program: { referenceVolume: 100 },
    weeks: [
      {
        week: { id: "week-1", label: "Week 1", sortOrder: 1 },
        recipe: { id: "recipe-1", weekId: "week-1", nutrientDeliveries: [] },
        dosages,
      },
    ],
  } as unknown as NutritionProgramDetail;
}

describe("week-dosage-cost-summary-model", () => {
  it("sums all priced dosages for a full week total", () => {
    const fertA = createTestFertilizer({ name: "A" }, domain);
    const fertB = createTestFertilizer({ name: "B" }, domain);
    const detail = detailWithWeekDosages([
      { fertilizer: fertA, quantity: 100, withPrice: true },
      { fertilizer: fertB, quantity: 200, withPrice: true },
    ]);
    const fertilizers = new Map([
      [fertA.id, fertA],
      [fertB.id, fertB],
    ]);
    const summary = buildWeekDosageCostSummary(detail, "week-1", {}, fertilizers, new Map());
    expect(summary.status).toBe("full");
    expect(summary.totalAmount).toBeCloseTo(15);
    expect(summary.currencyCode).toBe("BRL");
    expect(summary.warningMessage).toBeNull();
  });

  it("returns partial total with excluded count", () => {
    const priced = createTestFertilizer({ name: "Priced" }, domain);
    const unpriced = createTestFertilizer({ name: "Unpriced" }, domain);
    const detail = detailWithWeekDosages([
      { fertilizer: priced, quantity: 100, withPrice: true },
      { fertilizer: unpriced, quantity: 100, withPrice: false },
    ]);
    const fertilizers = new Map([
      [priced.id, priced],
      [unpriced.id, unpriced],
    ]);
    const summary = buildWeekDosageCostSummary(detail, "week-1", {}, fertilizers, new Map());
    expect(summary.status).toBe("partial");
    expect(summary.totalAmount).toBeCloseTo(5);
    expect(summary.warningMessage).toBe("Partial total — 1 fertilizer without price");
  });

  it("is unavailable when no dosage has price", () => {
    const unpriced = createTestFertilizer({ name: "Unpriced" }, domain);
    const detail = detailWithWeekDosages([{ fertilizer: unpriced, quantity: 10, withPrice: false }]);
    const summary = buildWeekDosageCostSummary(
      detail,
      "week-1",
      {},
      new Map([[unpriced.id, unpriced]]),
      new Map(),
    );
    expect(summary.status).toBe("unavailable");
    expect(summary.totalDisplay).toBe("Cost unavailable");
  });

  it("refuses mixed currencies", () => {
    const fertA = createTestFertilizer({ name: "A" }, domain);
    const fertB = createTestFertilizer({ name: "B" }, domain);
    const detail = detailWithWeekDosages([
      { fertilizer: fertA, quantity: 100, withPrice: true, currencyCode: "BRL" },
      { fertilizer: fertB, quantity: 100, withPrice: true, currencyCode: "USD" },
    ]);
    const fertilizers = new Map([
      [fertA.id, fertA],
      [fertB.id, fertB],
    ]);
    const summary = buildWeekDosageCostSummary(detail, "week-1", {}, fertilizers, new Map());
    expect(summary.status).toBe("mixed_currency");
    expect(summary.warningMessage).toBe("Costs cannot be summed across currencies");
  });

  it("updates total from cell drafts", () => {
    const fert = createTestFertilizer({ name: "A" }, domain);
    const detail = detailWithWeekDosages([{ fertilizer: fert, quantity: 100, withPrice: true }]);
    const fertilizers = new Map([[fert.id, fert]]);
    const before = buildWeekDosageCostSummary(detail, "week-1", {}, fertilizers, new Map());
    const after = buildWeekDosageCostSummary(
      detail,
      "week-1",
      { [`${fert.id}:recipe-1`]: "200" },
      fertilizers,
      new Map(),
    );
    expect(after.totalAmount).toBeGreaterThan(before.totalAmount ?? 0);
  });
});