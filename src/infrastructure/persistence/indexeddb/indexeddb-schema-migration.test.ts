import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createNutrient } from "../../../domain/nutrients";
import { IndexedDbNutrientRepository } from "./indexeddb-nutrient-repository";
import {
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_STORE,
  CULTIVIUM_DB_VERSION,
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
  NUTRIENT_STORE,
  FERTILIZER_PRICE_STORE,
  NUTRITION_PROGRAM_STORE,
  WEEK_STORE,
  RECIPE_STORE,
  DOSAGE_STORE,
  DOSAGE_SNAPSHOT_STORE,
} from "./db-schema";
import {
  assertCultiviumDatabaseSchema,
  deleteNutrientDatabase,
  openNutrientDatabase,
} from "./open-database";
import {
  initializeAppPersistence,
  resetAppPersistenceSingleton,
} from "./initialize-app-persistence";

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

function createIsolatedDbName(): string {
  return `cultivium-test-${randomUUID()}`;
}

describe("IndexedDB schema migration", () => {
  beforeEach(() => {
    resetAppPersistenceSingleton();
  });

  it("initializes a new database at the current version with all stores and indexes", async () => {
    const dbName = createIsolatedDbName();
    const db = await openNutrientDatabase({ dbName });
    expect(db.version).toBe(CULTIVIUM_DB_VERSION);
    assertCultiviumDatabaseSchema(db);
    expect(db.objectStoreNames.contains(NUTRIENT_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(FERTILIZER_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(FERTILIZER_COMPOSITION_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(NUTRITION_TABLE_STORE)).toBe(false);
    expect(db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)).toBe(false);
    expect(db.objectStoreNames.contains(FERTILIZER_PRICE_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(NUTRITION_PROGRAM_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(WEEK_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(RECIPE_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(DOSAGE_STORE)).toBe(true);
    expect(db.objectStoreNames.contains(DOSAGE_SNAPSHOT_STORE)).toBe(true);
    db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("upgrades an existing version-1 database preserving nutrient data", async () => {
    const dbName = createIsolatedDbName();
    const domain = { createId: sequentialUuid(), now: sequentialClock() };

    const dbV1 = await openNutrientDatabase({ dbName, dbVersion: 1 });
    const repository = new IndexedDbNutrientRepository(dbV1);
    const manual = createNutrient(
      { name: "Cobalto", symbol: "Co", category: "micronutriente" },
      [],
      domain,
    );
    await repository.insert(manual);
    dbV1.close();

    const dbV2 = await openNutrientDatabase({ dbName });
    expect(dbV2.version).toBe(CULTIVIUM_DB_VERSION);
    assertCultiviumDatabaseSchema(dbV2);

    const reopened = new IndexedDbNutrientRepository(dbV2);
    const saved = await reopened.findById(manual.id);
    expect(saved?.symbol).toBe("Co");
    expect(saved?.name).toBe("Cobalto");

    dbV2.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("repeated upgrades do not duplicate nutrient seed or lose user edits", async () => {
    const dbName = createIsolatedDbName();
    const seedDeps = { createId: sequentialUuid(), now: sequentialClock() };

    const first = await initializeAppPersistence({ dbName, seedDependencies: seedDeps });
    expect(await first.nutrientRepository.list()).toHaveLength(16);

    const phosphorus = (await first.nutrientRepository.list()).find((item) => item.symbol === "P")!;
    await first.nutrientRepository.replace({
      ...phosphorus,
      name: "Phosphorus curated",
      updatedAt: "2026-12-07T19:00:00.000Z",
    });
    first.db.close();

    resetAppPersistenceSingleton(dbName);
    const second = await initializeAppPersistence({ dbName, seedDependencies: seedDeps });
    expect(await second.nutrientRepository.list()).toHaveLength(16);
    expect((await second.nutrientRepository.findById(phosphorus.id))?.name).toBe(
      "Phosphorus curated",
    );

    second.db.close();
    await deleteNutrientDatabase({ dbName });
  });
});