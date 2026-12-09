import {
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
} from "../db-schema";

export function dropLegacyNutritionTableObjectStores(db: IDBDatabase): void {
  if (db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
    db.deleteObjectStore(NUTRITION_TABLE_ROW_STORE);
  }
  if (db.objectStoreNames.contains(NUTRITION_TABLE_STORE)) {
    db.deleteObjectStore(NUTRITION_TABLE_STORE);
  }
}

export function hasLegacyNutritionTableObjectStores(db: IDBDatabase): boolean {
  return (
    db.objectStoreNames.contains(NUTRITION_TABLE_STORE) ||
    db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)
  );
}