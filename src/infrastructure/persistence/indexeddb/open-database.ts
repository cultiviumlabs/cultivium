import {
  FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER,
  FERTILIZER_COMPOSITION_INDEX_BY_NUTRIENT,
  FERTILIZER_COMPOSITION_INDEX_PAIR_KEY,
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_INDEX_NAME_KEY,
  FERTILIZER_STORE,
  NUTRIENT_INDEX_NAME_KEY,
  NUTRIENT_INDEX_SYMBOL_KEY,
  NUTRIENT_STORE,
  CULTIVIUM_DB_NAME,
  CULTIVIUM_DB_LEGACY_STORE_DROP_VERSION,
  CULTIVIUM_DB_LEGACY_SUNSET_VERSION,
  CULTIVIUM_DB_VERSION,
  NUTRITION_TABLE_ROW_INDEX_BY_FERTILIZER,
  NUTRITION_TABLE_ROW_INDEX_BY_TABLE,
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
  FERTILIZER_PRICE_STORE,
  FERTILIZER_PRICE_INDEX_BY_FERTILIZER,
  NUTRITION_PROGRAM_STORE,
  WEEK_STORE,
  WEEK_INDEX_BY_PROGRAM,
  RECIPE_STORE,
  RECIPE_INDEX_BY_WEEK,
  DOSAGE_STORE,
  DOSAGE_INDEX_BY_RECIPE,
  DOSAGE_INDEX_BY_FERTILIZER,
  DOSAGE_SNAPSHOT_STORE,
  DOSAGE_SNAPSHOT_INDEX_BY_FERTILIZER,
} from "./db-schema";
import { IndexedDbError, IndexedDbErrorCode, wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  toFertilizerComposition,
  type PersistedFertilizerCompositionRecord,
} from "./fertilizer-composition-record";
import type { DosageSnapshot } from "../../../domain/dosage-snapshots/dosage-snapshot";
import type { FertilizerPrice } from "../../../domain/fertilizer-prices/fertilizer-price";
import type { Dosage } from "../../../domain/nutrition-programs/dosage";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";
import { dropLegacyNutritionTableObjectStores } from "./migrations/drop-legacy-nutrition-table-object-stores";

export type OpenNutrientDatabaseOptions = {
  readonly dbName?: string;
  readonly dbVersion?: number;
  readonly factory?: IDBFactory;
};

function upgradeNutrientStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(NUTRIENT_STORE)) {
    return;
  }

  const store = db.createObjectStore(NUTRIENT_STORE, { keyPath: "id" });
  store.createIndex(NUTRIENT_INDEX_NAME_KEY, "nameKey", { unique: true });
  store.createIndex(NUTRIENT_INDEX_SYMBOL_KEY, "symbolKey", { unique: true });
}

function upgradeFertilizerStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(FERTILIZER_STORE)) {
    return;
  }

  const store = db.createObjectStore(FERTILIZER_STORE, { keyPath: "id" });
  store.createIndex(FERTILIZER_INDEX_NAME_KEY, "nameKey", { unique: true });
}

function upgradeFertilizerCompositionStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(FERTILIZER_COMPOSITION_STORE)) {
    return;
  }

  const store = db.createObjectStore(FERTILIZER_COMPOSITION_STORE, { keyPath: "id" });
  store.createIndex(FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER, "fertilizerId", {
    unique: false,
  });
  store.createIndex(FERTILIZER_COMPOSITION_INDEX_BY_NUTRIENT, "nutrientId", {
    unique: false,
  });
  store.createIndex(FERTILIZER_COMPOSITION_INDEX_PAIR_KEY, "fertilizerNutrientPair", {
    unique: true,
  });
}

function upgradeNutritionTableStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(NUTRITION_TABLE_STORE)) {
    return;
  }

  db.createObjectStore(NUTRITION_TABLE_STORE, { keyPath: "id" });
}

function upgradeNutritionTableRowStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
    return;
  }

  const store = db.createObjectStore(NUTRITION_TABLE_ROW_STORE, { keyPath: "id" });
  store.createIndex(NUTRITION_TABLE_ROW_INDEX_BY_TABLE, "nutritionTableId", {
    unique: false,
  });
  store.createIndex(NUTRITION_TABLE_ROW_INDEX_BY_FERTILIZER, "fertilizerId", {
    unique: false,
  });
}

function upgradeFertilizerPriceStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(FERTILIZER_PRICE_STORE)) {
    return;
  }
  const store = db.createObjectStore(FERTILIZER_PRICE_STORE, { keyPath: "id" });
  store.createIndex(FERTILIZER_PRICE_INDEX_BY_FERTILIZER, "fertilizerId", { unique: false });
}

function upgradeNutritionProgramStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(NUTRITION_PROGRAM_STORE)) {
    return;
  }
  db.createObjectStore(NUTRITION_PROGRAM_STORE, { keyPath: "id" });
}

function upgradeWeekStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(WEEK_STORE)) {
    return;
  }
  const store = db.createObjectStore(WEEK_STORE, { keyPath: "id" });
  store.createIndex(WEEK_INDEX_BY_PROGRAM, "programId", { unique: false });
}

function upgradeRecipeStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(RECIPE_STORE)) {
    return;
  }
  const store = db.createObjectStore(RECIPE_STORE, { keyPath: "id" });
  store.createIndex(RECIPE_INDEX_BY_WEEK, "weekId", { unique: true });
}

function upgradeDosageStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(DOSAGE_STORE)) {
    return;
  }
  const store = db.createObjectStore(DOSAGE_STORE, { keyPath: "id" });
  store.createIndex(DOSAGE_INDEX_BY_RECIPE, "recipeId", { unique: false });
  store.createIndex(DOSAGE_INDEX_BY_FERTILIZER, "fertilizerId", { unique: false });
}

function upgradeDosageSnapshotStore(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(DOSAGE_SNAPSHOT_STORE)) {
    return;
  }
  const store = db.createObjectStore(DOSAGE_SNAPSHOT_STORE, { keyPath: "id" });
  store.createIndex(DOSAGE_SNAPSHOT_INDEX_BY_FERTILIZER, "fertilizerId", { unique: false });
}

function upgradeDatabaseSchema(db: IDBDatabase, oldVersion: number): void {
  upgradeNutrientStore(db);
  upgradeFertilizerStore(db);
  upgradeFertilizerCompositionStore(db);
  const includeLegacyNutritionTableStores =
    db.version < CULTIVIUM_DB_LEGACY_SUNSET_VERSION ||
    (oldVersion > 0 && oldVersion < CULTIVIUM_DB_LEGACY_SUNSET_VERSION);
  if (includeLegacyNutritionTableStores) {
    upgradeNutritionTableStore(db);
    upgradeNutritionTableRowStore(db);
  }
  upgradeFertilizerPriceStore(db);
  upgradeNutritionProgramStore(db);
  upgradeWeekStore(db);
  upgradeRecipeStore(db);
  upgradeDosageStore(db);
  upgradeDosageSnapshotStore(db);

  if (
    db.version >= CULTIVIUM_DB_LEGACY_STORE_DROP_VERSION &&
    oldVersion >= CULTIVIUM_DB_LEGACY_SUNSET_VERSION &&
    oldVersion < db.version
  ) {
    dropLegacyNutritionTableObjectStores(db);
  }
}

export function openNutrientDatabase(
  options: OpenNutrientDatabaseOptions = {},
): Promise<IDBDatabase> {
  const factory = options.factory ?? globalThis.indexedDB;
  if (factory === undefined) {
    return Promise.reject(
      new IndexedDbError(
        "IndexedDB is not available in this environment.",
        IndexedDbErrorCode.UNAVAILABLE,
      ),
    );
  }

  const dbName = options.dbName ?? CULTIVIUM_DB_NAME;
  const dbVersion = options.dbVersion ?? CULTIVIUM_DB_VERSION;

  return new Promise((resolve, reject) => {
    const request = factory.open(dbName, dbVersion);

    request.onerror = () => {
      reject(
        wrapIndexedDbFailure(
          "open the database",
          request.error ??
            new IndexedDbError(
              "Could not open the local database.",
              IndexedDbErrorCode.OPEN_FAILED,
            ),
          IndexedDbErrorCode.OPEN_FAILED,
        ),
      );
    };

    request.onblocked = () => {
      reject(
        new IndexedDbError(
          "Opening the local database is blocked by another open connection. Close other tabs and try again.",
          IndexedDbErrorCode.BLOCKED,
        ),
      );
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      try {
        upgradeDatabaseSchema(db, event.oldVersion);
      } catch (cause) {
        db.close();
        reject(
          wrapIndexedDbFailure(
            "upgrade the database schema",
            cause,
            IndexedDbErrorCode.UPGRADE_FAILED,
          ),
        );
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

export async function deleteNutrientDatabase(
  options: Pick<OpenNutrientDatabaseOptions, "dbName" | "factory"> = {},
): Promise<void> {
  const factory = options.factory ?? globalThis.indexedDB;
  if (factory === undefined) {
    throw new IndexedDbError(
      "IndexedDB is not available in this environment.",
      IndexedDbErrorCode.UNAVAILABLE,
    );
  }

  const dbName = options.dbName ?? CULTIVIUM_DB_NAME;

  await new Promise<void>((resolve, reject) => {
    const request = factory.deleteDatabase(dbName);
    request.onerror = () => {
      reject(wrapIndexedDbFailure("delete the database", request.error));
    };
    request.onblocked = () => {
      reject(
        new IndexedDbError(
          "Deleting the local database is blocked by another open connection.",
          IndexedDbErrorCode.DELETE_BLOCKED,
        ),
      );
    };
    request.onsuccess = () => {
      resolve();
    };
  });
}

function assertStoreHasIndex(
  store: IDBObjectStore,
  indexName: string,
  objectStoreName: string,
): void {
  if (!store.indexNames.contains(indexName)) {
    throw new IndexedDbError(
      `Index "${indexName}" was not found on "${objectStoreName}".`,
      IndexedDbErrorCode.SCHEMA_INVALID,
    );
  }
}

export function assertNutrientStoreSchema(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(NUTRIENT_STORE)) {
    throw new IndexedDbError(
      `Object store "${NUTRIENT_STORE}" was not found.`,
      IndexedDbErrorCode.SCHEMA_INVALID,
    );
  }

  const transaction = db.transaction(NUTRIENT_STORE, "readonly");
  const store = transaction.objectStore(NUTRIENT_STORE);
  assertStoreHasIndex(store, NUTRIENT_INDEX_NAME_KEY, NUTRIENT_STORE);
  assertStoreHasIndex(store, NUTRIENT_INDEX_SYMBOL_KEY, NUTRIENT_STORE);
}

export function assertCultiviumDatabaseSchema(db: IDBDatabase): void {
  assertNutrientStoreSchema(db);

  if (!db.objectStoreNames.contains(FERTILIZER_STORE)) {
    throw new IndexedDbError(
      `Object store "${FERTILIZER_STORE}" was not found.`,
      IndexedDbErrorCode.SCHEMA_INVALID,
    );
  }
  if (!db.objectStoreNames.contains(FERTILIZER_COMPOSITION_STORE)) {
    throw new IndexedDbError(
      `Object store "${FERTILIZER_COMPOSITION_STORE}" was not found.`,
      IndexedDbErrorCode.SCHEMA_INVALID,
    );
  }
  const fertilizerTx = db.transaction(FERTILIZER_STORE, "readonly");
  assertStoreHasIndex(
    fertilizerTx.objectStore(FERTILIZER_STORE),
    FERTILIZER_INDEX_NAME_KEY,
    FERTILIZER_STORE,
  );

  const compositionTx = db.transaction(FERTILIZER_COMPOSITION_STORE, "readonly");
  const compositionStore = compositionTx.objectStore(FERTILIZER_COMPOSITION_STORE);
  assertStoreHasIndex(
    compositionStore,
    FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER,
    FERTILIZER_COMPOSITION_STORE,
  );
  assertStoreHasIndex(
    compositionStore,
    FERTILIZER_COMPOSITION_INDEX_BY_NUTRIENT,
    FERTILIZER_COMPOSITION_STORE,
  );
  assertStoreHasIndex(
    compositionStore,
    FERTILIZER_COMPOSITION_INDEX_PAIR_KEY,
    FERTILIZER_COMPOSITION_STORE,
  );

  const p1Stores: Array<{ name: string; indexes: string[] }> = [
    { name: FERTILIZER_PRICE_STORE, indexes: [FERTILIZER_PRICE_INDEX_BY_FERTILIZER] },
    { name: NUTRITION_PROGRAM_STORE, indexes: [] },
    { name: WEEK_STORE, indexes: [WEEK_INDEX_BY_PROGRAM] },
    { name: RECIPE_STORE, indexes: [RECIPE_INDEX_BY_WEEK] },
    {
      name: DOSAGE_STORE,
      indexes: [DOSAGE_INDEX_BY_RECIPE, DOSAGE_INDEX_BY_FERTILIZER],
    },
    { name: DOSAGE_SNAPSHOT_STORE, indexes: [DOSAGE_SNAPSHOT_INDEX_BY_FERTILIZER] },
  ];

  for (const entry of p1Stores) {
    if (!db.objectStoreNames.contains(entry.name)) {
      throw new IndexedDbError(
        `Object store "${entry.name}" was not found.`,
        IndexedDbErrorCode.SCHEMA_INVALID,
      );
    }
    if (entry.indexes.length === 0) {
      continue;
    }
    const tx = db.transaction(entry.name, "readonly");
    const store = tx.objectStore(entry.name);
    for (const indexName of entry.indexes) {
      assertStoreHasIndex(store, indexName, entry.name);
    }
  }
}

export async function hydrateReferenceRegistryFromDatabase(
  db: IDBDatabase,
  registry: PersistedReferenceRegistry,
): Promise<void> {
  registry.clear();

  const storeNames = [
    FERTILIZER_COMPOSITION_STORE,
    DOSAGE_STORE,
    DOSAGE_SNAPSHOT_STORE,
    FERTILIZER_PRICE_STORE,
  ];
  const transaction = db.transaction(storeNames, "readonly");
  const compositionStore = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);
  const dosageStore = transaction.objectStore(DOSAGE_STORE);
  const snapshotStore = transaction.objectStore(DOSAGE_SNAPSHOT_STORE);

  const compositionRecords = (await idbRequest(
    compositionStore.getAll(),
  )) as PersistedFertilizerCompositionRecord[];
  const dosageRecords = (await idbRequest(dosageStore.getAll())) as Dosage[];
  const snapshotRecords = (await idbRequest(snapshotStore.getAll())) as DosageSnapshot[];
  const priceRecords = db.objectStoreNames.contains(FERTILIZER_PRICE_STORE)
    ? ((await idbRequest(transaction.objectStore(FERTILIZER_PRICE_STORE).getAll())) as FertilizerPrice[])
    : [];

  await idbTransactionDone(transaction);

  for (const record of compositionRecords) {
    registry.trackComposition(toFertilizerComposition(record));
  }
  for (const dosage of dosageRecords) {
    registry.trackDosage(dosage);
  }
  for (const snapshot of snapshotRecords) {
    registry.trackSnapshot(snapshot);
  }
  for (const price of priceRecords) {
    registry.trackPrice(price);
  }
}