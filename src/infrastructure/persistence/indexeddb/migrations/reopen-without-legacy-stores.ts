import {
  CULTIVIUM_DB_LEGACY_STORE_DROP_VERSION,
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
} from "../db-schema";
import { idbRequest, idbTransactionDone } from "../idb-promises";
import { openNutrientDatabase, type OpenNutrientDatabaseOptions } from "../open-database";

async function countAllInStore(db: IDBDatabase, storeName: string): Promise<number> {
  const transaction = db.transaction(storeName, "readonly");
  const count = await idbRequest(transaction.objectStore(storeName).count());
  await idbTransactionDone(transaction);
  return count;
}

async function legacyStoresAreEmpty(db: IDBDatabase): Promise<boolean> {
  if (db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
    if ((await countAllInStore(db, NUTRITION_TABLE_ROW_STORE)) > 0) {
      return false;
    }
  }
  if (db.objectStoreNames.contains(NUTRITION_TABLE_STORE)) {
    if ((await countAllInStore(db, NUTRITION_TABLE_STORE)) > 0) {
      return false;
    }
  }
  return true;
}

/**
 * After migration + purge, empty legacy object stores remain until a version change drops them.
 * Reopens at the next schema version when stores are empty (e.g. upgrade jumped 4 → 7 without a 5→6 drop).
 */
export async function reopenDatabaseWithoutLegacyStoresIfNeeded(
  db: IDBDatabase,
  options: OpenNutrientDatabaseOptions,
): Promise<IDBDatabase> {
  const hasLegacy =
    db.objectStoreNames.contains(NUTRITION_TABLE_STORE) ||
    db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE);
  if (!hasLegacy) {
    return db;
  }
  if (!(await legacyStoresAreEmpty(db))) {
    return db;
  }
  const dbName = db.name;
  const targetVersion = Math.max(db.version + 1, CULTIVIUM_DB_LEGACY_STORE_DROP_VERSION + 1);
  db.close();
  return openNutrientDatabase({ ...options, dbName, dbVersion: targetVersion });
}