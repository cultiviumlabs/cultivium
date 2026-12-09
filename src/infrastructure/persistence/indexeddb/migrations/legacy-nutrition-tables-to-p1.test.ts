import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../../../domain/fertilizer-compositions/fertilizer-composition";
import { MIGRATION_WEEK_LABEL } from "../../../../domain/nutrition-programs/week";
import { migrateLegacyNutritionTablesToP1 } from "./legacy-nutrition-tables-to-p1";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T16:00:00.000Z"),
};

describe("migrateLegacyNutritionTablesToP1", () => {
  it("maps each legacy table to one program with Week 1 and dosages", () => {
    const fertilizer = createTestFertilizer({ name: "MKP" }, domain);
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        nutrientSymbol: "P",
        declaredValue: 52,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P2O5",
      },
      domain,
    );
    const tableId = "00000000-0000-4000-8000-000000000201";
    const rowId = "00000000-0000-4000-8000-000000000202";
    const timestamp = domain.now().toISOString();
    const table = {
      id: tableId,
      name: "Spring batch",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const row = {
      id: rowId,
      nutritionTableId: tableId,
      fertilizerId: fertilizer.id,
      quantity: 2,
      quantityUnit: "G" as const,
      referenceVolume: 10,
      referenceVolumeUnit: "L" as const,
      sortOrder: 1,
    };

    const result = migrateLegacyNutritionTablesToP1({
      tables: [table],
      rows: [row],
      fertilizersById: new Map([[fertilizer.id, fertilizer]]),
      compositionsByFertilizerId: new Map([[fertilizer.id, [composition]]]),
      prices: [],
      migrationInstant: domain.now(),
      createId: domain.createId,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.bundle.programs).toHaveLength(1);
    expect(result.bundle.weeks).toHaveLength(1);
    expect(result.bundle.recipes).toHaveLength(1);
    expect(result.bundle.dosages).toHaveLength(1);
    expect(result.bundle.snapshots).toHaveLength(1);

    expect(result.bundle.programs[0]?.name).toBe("Spring batch");
    expect(result.bundle.weeks[0]?.label).toBe(MIGRATION_WEEK_LABEL);
    expect(result.bundle.snapshots[0]?.snapshotOrigin).toBe("SCHEMA_MIGRATION");
  });
});