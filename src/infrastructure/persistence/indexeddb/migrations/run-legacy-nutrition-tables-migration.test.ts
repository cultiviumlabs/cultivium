import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { archiveFertilizer } from "../../../../domain/fertilizers/fertilizer";
import { createTestFertilizer } from "../../../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../../../domain/fertilizer-compositions/fertilizer-composition";
import { IndexedDbFertilizerCompositionRepository } from "../indexeddb-fertilizer-composition-repository";
import { IndexedDbFertilizerRepository } from "../indexeddb-fertilizer-repository";
import { IndexedDbNutritionProgramRepository } from "../indexeddb-nutrition-program-repository";
import { deleteNutrientDatabase, openNutrientDatabase } from "../open-database";
import { seedLegacyNutritionTableRecords } from "./legacy-persisted-nutrition-table.test-helpers";
import { runLegacyNutritionTablesMigrationIfNeeded } from "./run-legacy-nutrition-tables-migration";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T20:00:00.000Z"),
};

describe("runLegacyNutritionTablesMigrationIfNeeded", () => {
  it("migrates legacy rows into P1 stores on startup", async () => {
    const dbName = `cultivium-migration-${randomUUID()}`;
    const db = await openNutrientDatabase({ dbName, dbVersion: 4 });

    const fertilizer = createTestFertilizer({ name: "Legacy fert" }, domain);
    await new IndexedDbFertilizerRepository(db).insert(fertilizer);
    await new IndexedDbFertilizerCompositionRepository(db).insert(
      createFertilizerComposition(
        {
          fertilizerId: fertilizer.id,
          nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          nutrientSymbol: "K",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "K",
        },
        domain,
      ),
    );

    const tableId = "00000000-0000-4000-8000-000000000099";
    const rowId = "00000000-0000-4000-8000-000000000100";
  const timestamp = domain.now().toISOString();
    await seedLegacyNutritionTableRecords(db, {
      table: {
        id: tableId,
        name: "Legacy plan",
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      rows: [
        {
          id: rowId,
          nutritionTableId: tableId,
          fertilizerId: fertilizer.id,
          quantity: 3,
          quantityUnit: "G",
          referenceVolume: 10,
          referenceVolumeUnit: "L",
          sortOrder: 1,
        },
      ],
    });

    const status = await runLegacyNutritionTablesMigrationIfNeeded(db, {
      migrationInstant: domain.now(),
    });
    expect(status.kind).toBe("migrated");
    if (status.kind !== "migrated") {
      db.close();
      await deleteNutrientDatabase({ dbName });
      return;
    }

    const programs = await new IndexedDbNutritionProgramRepository(db).list();
    expect(programs).toHaveLength(1);
    expect(programs[0]?.name).toBe("Legacy plan");

    const second = await runLegacyNutritionTablesMigrationIfNeeded(db);
    expect(second).toEqual({ kind: "skipped", reason: "already_migrated" });

    db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("defers migration with warnings until explicit confirmation", async () => {
    const dbName = `cultivium-migration-warn-${randomUUID()}`;
    const db = await openNutrientDatabase({ dbName, dbVersion: 4 });

    let fertilizer = createTestFertilizer({ name: "Archived legacy fert" }, domain);
    fertilizer = archiveFertilizer(fertilizer, {
      now: () => new Date("2026-12-07T19:00:00.000Z"),
    });
    await new IndexedDbFertilizerRepository(db).insert(fertilizer);
    await new IndexedDbFertilizerCompositionRepository(db).insert(
      createFertilizerComposition(
        {
          fertilizerId: fertilizer.id,
          nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          nutrientSymbol: "K",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "K",
        },
        domain,
      ),
    );

    const tableId = "00000000-0000-4000-8000-000000000088";
    const rowId = "00000000-0000-4000-8000-000000000089";
    const timestamp = domain.now().toISOString();
    await seedLegacyNutritionTableRecords(db, {
      table: {
        id: tableId,
        name: "Archived fert plan",
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      rows: [
        {
          id: rowId,
          nutritionTableId: tableId,
          fertilizerId: fertilizer.id,
          quantity: 2,
          quantityUnit: "G",
          referenceVolume: 10,
          referenceVolumeUnit: "L",
          sortOrder: 1,
        },
      ],
    });

    const status = await runLegacyNutritionTablesMigrationIfNeeded(db, {
      migrationInstant: domain.now(),
    });
    expect(status.kind).toBe("awaiting_confirmation");
    if (status.kind !== "awaiting_confirmation") {
      db.close();
      await deleteNutrientDatabase({ dbName });
      return;
    }
    expect(status.warnings.length).toBeGreaterThan(0);
    expect(status.programCount).toBe(1);

    const programsBeforeConfirm = await new IndexedDbNutritionProgramRepository(db).list();
    expect(programsBeforeConfirm).toHaveLength(0);

    db.close();
    await deleteNutrientDatabase({ dbName });
  });
});