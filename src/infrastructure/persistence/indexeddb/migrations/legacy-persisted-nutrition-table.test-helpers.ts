import {
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
} from "../db-schema";
import { idbRequest, idbTransactionDone } from "../idb-promises";
import type {
  LegacyPersistedNutritionTable,
  LegacyPersistedNutritionTableRow,
} from "./legacy-persisted-nutrition-table";

export async function seedLegacyNutritionTableRecords(
  db: IDBDatabase,
  input: {
    readonly table: LegacyPersistedNutritionTable;
    readonly rows: readonly LegacyPersistedNutritionTableRow[];
  },
): Promise<void> {
  const storeNames = [NUTRITION_TABLE_STORE, NUTRITION_TABLE_ROW_STORE].filter((name) =>
    db.objectStoreNames.contains(name),
  );
  if (storeNames.length === 0) {
    throw new Error("Legacy nutrition table stores are not present on this database.");
  }

  const transaction = db.transaction(storeNames, "readwrite");
  if (db.objectStoreNames.contains(NUTRITION_TABLE_STORE)) {
    await idbRequest(transaction.objectStore(NUTRITION_TABLE_STORE).put(input.table));
  }
  if (db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
    const rowStore = transaction.objectStore(NUTRITION_TABLE_ROW_STORE);
    for (const row of input.rows) {
      await idbRequest(rowStore.put(row));
    }
  }
  await idbTransactionDone(transaction);
}