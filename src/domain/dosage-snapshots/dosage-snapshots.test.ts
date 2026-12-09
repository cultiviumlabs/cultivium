import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";
import { createFertilizerPrice } from "../fertilizer-prices/fertilizer-price";
import { buildDosageSnapshot } from "./build-dosage-snapshot";
import {
  attachActiveSnapshot,
  createDosage,
  hasDosageApplicationChange,
  updateDosageApplication,
} from "../nutrition-programs/dosage";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T15:00:00.000Z"),
};

describe("buildDosageSnapshot", () => {
  it("captures application, composition and price on USER_CREATION", () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "11111111-1111-4111-8111-111111111111",
        nutrientSymbol: "Ca",
        declaredValue: 19,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "ELEMENTAL",
      },
      domain,
    );
    const price = createFertilizerPrice(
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

    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 10,
        quantityUnit: "G",
        referenceVolume: 100,
        referenceVolumeUnit: "L",
        vigentePrice: price,
      },
      domain,
    );

    expect(snapshot.snapshotOrigin).toBe("USER_CREATION");
    expect(snapshot.applicationCapture.quantity).toBe(10);
    expect(snapshot.applicationCapture.unitPriceAmount).toBeCloseTo(0.05);
    expect(snapshot.applicationCapture.captureDate).toBe("2026-12-07");
    expect(snapshot.compositionEntries).toHaveLength(1);
    expect(snapshot.physicalState).toBe("SOLID");
    expect(snapshot.packageQuantityValue).toBe(1000);
    expect(snapshot.packageQuantityUnit).toBe("G");
    expect(snapshot.netWeightGrams).toBe(1000);
  });

  it("captures unit price when quantity is zero and a vigente price exists", () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "11111111-1111-4111-8111-111111111111",
        nutrientSymbol: "Ca",
        declaredValue: 19,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "ELEMENTAL",
      },
      domain,
    );
    const price = createFertilizerPrice(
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

    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: 100,
        referenceVolumeUnit: "L",
        vigentePrice: price,
      },
      domain,
    );

    expect(snapshot.priceCapture.status).toBe("PRESENT");
    expect(snapshot.applicationCapture.quantity).toBe(0);
    expect(snapshot.applicationCapture.unitPriceAmount).toBeCloseTo(0.05);
    expect(snapshot.applicationCapture.unitPriceCurrencyCode).toBe("BRL");
  });

  it("marks price absent when vigente price cannot be converted to the dosage unit", () => {
    const fertilizer = createTestFertilizer({ name: "Granular" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "11111111-1111-4111-8111-111111111111",
        nutrientSymbol: "N",
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );
    const price = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "L",
        effectiveDate: "2026-12-07",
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
        vigentePrice: price,
      },
      domain,
    );

    expect(snapshot.priceCapture.status).toBe("ABSENT");
    expect(snapshot.applicationCapture.unitPriceAmount).toBeUndefined();
  });

  it("marks price absent when no vigente price", () => {
    const fertilizer = createTestFertilizer({ name: "Water soluble" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "11111111-1111-4111-8111-111111111111",
        nutrientSymbol: "N",
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "N",
      },
      domain,
    );

    const snapshot = buildDosageSnapshot({
      fertilizer,
      compositions: [composition],
      snapshotOrigin: "SCHEMA_MIGRATION",
      quantity: 5,
      quantityUnit: "ML",
      referenceVolume: 10,
      referenceVolumeUnit: "L",
    });

    expect(snapshot.priceCapture.status).toBe("ABSENT");
    expect(snapshot.applicationCapture.unitPriceAmount).toBeUndefined();
  });
});

describe("dosage application revision", () => {
  it("detects material application changes", () => {
    const dosage = createDosage({
      recipeId: "22222222-2222-4222-8222-222222222222",
      fertilizerId: "33333333-3333-4333-8333-333333333333",
      activeSnapshotId: "44444444-4444-4444-8444-444444444444",
      quantity: 10,
      quantityUnit: "G",
      sortOrder: 1,
    });

    const updated = updateDosageApplication(dosage, { quantity: 12 });
    expect(hasDosageApplicationChange(dosage, updated)).toBe(true);
    expect(attachActiveSnapshot(updated, "55555555-5555-4555-8555-555555555555").activeSnapshotId).toBe(
      "55555555-5555-4555-8555-555555555555",
    );
  });
});