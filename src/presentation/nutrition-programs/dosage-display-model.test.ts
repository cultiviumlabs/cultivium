import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import {
  buildDosageCostViewModel,
  formatDosageApplication,
  formatDosageCostLine,
  resolveDosageLineCostAmount,
  snapshotOriginUserLabel,
} from "./dosage-display-model";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T12:00:00.000Z"),
};

describe("dosage display model", () => {
  it("formats application and migration label", () => {
    const dosage = createDosage(
      {
        recipeId: "22222222-2222-4222-8222-222222222222",
        fertilizerId: "33333333-3333-4333-8333-333333333333",
        activeSnapshotId: "44444444-4444-4444-8444-444444444444",
        quantity: 10,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );

    expect(formatDosageApplication(dosage, 100)).toBe("10 G per 100 L");

    expect(formatDosageApplication(dosage, 100, "L", 5.5)).toBe("5.5 G per 100 L");

    const fertilizer = createTestFertilizer({ name: "Test" }, domain);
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
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "SCHEMA_MIGRATION",
        quantity: 10,
        quantityUnit: "G",
        referenceVolume: 100,
        referenceVolumeUnit: "L",
      },
      domain,
    );

    expect(snapshotOriginUserLabel(snapshot.snapshotOrigin)).toBe("Migrated snapshot");
    expect(formatDosageCostLine(snapshot)).toContain("Cost unavailable");
  });

  it("estimates cost from current catalog price when the snapshot has no price", () => {
    const fertilizer = createTestFertilizer({ name: "MAP" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        nutrientSymbol: "P",
        declaredValue: 11,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      domain,
    );
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: 100,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const catalogPrice = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "KG",
        effectiveDate: "2026-12-07",
      },
      domain,
    );

    const zeroAmount = buildDosageCostViewModel({
      snapshot,
      quantity: 0,
      quantityUnit: "G",
      fertilizer,
      catalogPrice,
    });
    expect(zeroAmount.headline).toContain("Estimated cost 0.00 BRL");
    expect(zeroAmount.headline).toContain("current catalog price");
    expect(zeroAmount.detail).toContain("Amount is 0");
    expect(zeroAmount.detail).toContain("0.05 BRL per g");

    const withAmount = buildDosageCostViewModel({
      snapshot,
      quantity: 200,
      quantityUnit: "G",
      fertilizer,
      catalogPrice,
    });
    expect(withAmount.headline).toContain("Estimated cost 10.00 BRL");

    const lineFromCatalog = resolveDosageLineCostAmount({
      snapshot,
      quantity: 200,
      quantityUnit: "G",
      fertilizer,
      catalogPrice,
    });
    expect(lineFromCatalog?.lineTotalAmount).toBeCloseTo(10);
    expect(lineFromCatalog?.currencyCode).toBe("BRL");
    expect(lineFromCatalog?.source).toBe("CATALOG");

    const lineZero = resolveDosageLineCostAmount({
      snapshot,
      quantity: 0,
      quantityUnit: "G",
      fertilizer,
      catalogPrice,
    });
    expect(lineZero?.lineTotalAmount).toBe(0);

    expect(
      resolveDosageLineCostAmount({
        snapshot,
        quantity: 10,
        quantityUnit: "G",
        fertilizer,
      }),
    ).toBeUndefined();
  });
});