import {
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
} from "../db-schema";
import { wrapIndexedDbFailure } from "../idb-errors";
import { idbRequest, idbTransactionDone } from "../idb-promises";
export async function purgeLegacyNutritionTableStores(db: IDBDatabase): Promise<boolean> {
  const storeNames = [NUTRITION_TABLE_STORE, NUTRITION_TABLE_ROW_STORE].filter((name) =>
    db.objectStoreNames.contains(name),
  );
  if (storeNames.length === 0) {
    return false;
  }

  const transaction = db.transaction(storeNames, "readwrite");
  try {
    if (db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
      await idbRequest(transaction.objectStore(NUTRITION_TABLE_ROW_STORE).clear());
    }
    if (db.objectStoreNames.contains(NUTRITION_TABLE_STORE)) {
      await idbRequest(transaction.objectStore(NUTRITION_TABLE_STORE).clear());
    }
    await idbTransactionDone(transaction);
    return true;
  } catch (cause) {
    transaction.abort();
    throw wrapIndexedDbFailure("purge legacy nutrition table stores", cause);
  }
}