import type { RecipeRepository } from "../../../application/nutrition-programs/recipe-repository";
import {
  assertValidRecipeRecord,
  type Recipe,
} from "../../../domain/nutrition-programs/recipe";

function normalizeRecipeRecord(record: Recipe): Recipe {
  const nutrientDeliveries = record.nutrientDeliveries ?? [];
  const normalized: Recipe = { ...record, nutrientDeliveries };
  assertValidRecipeRecord(normalized);
  return normalized;
}
import { RECIPE_INDEX_BY_WEEK, RECIPE_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";

export class IndexedDbRecipeRepository implements RecipeRepository {
  constructor(private readonly db: IDBDatabase) {}

  async findById(id: string): Promise<Recipe | undefined> {
    const transaction = this.db.transaction(RECIPE_STORE, "readonly");
    const store = transaction.objectStore(RECIPE_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : normalizeRecipeRecord(record as Recipe);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load recipe", cause);
    }
  }

  async findByWeekId(weekId: string): Promise<Recipe | undefined> {
    const transaction = this.db.transaction(RECIPE_STORE, "readonly");
    const index = transaction.objectStore(RECIPE_STORE).index(RECIPE_INDEX_BY_WEEK);
    try {
      const record = await idbRequest(index.get(weekId));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : normalizeRecipeRecord(record as Recipe);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load recipe by week", cause);
    }
  }

  async update(recipe: Recipe): Promise<void> {
    assertValidRecipeRecord(recipe);
    const transaction = this.db.transaction(RECIPE_STORE, "readwrite");
    const store = transaction.objectStore(RECIPE_STORE);
    try {
      await idbRequest(store.put(recipe));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("update recipe", cause);
    }
  }

  async insert(recipe: Recipe): Promise<void> {
    assertValidRecipeRecord(recipe);
    const transaction = this.db.transaction(RECIPE_STORE, "readwrite");
    const store = transaction.objectStore(RECIPE_STORE);
    try {
      await idbRequest(store.add(recipe));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert recipe", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(RECIPE_STORE, "readwrite");
    const store = transaction.objectStore(RECIPE_STORE);
    try {
      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("remove recipe", cause);
    }
  }
}