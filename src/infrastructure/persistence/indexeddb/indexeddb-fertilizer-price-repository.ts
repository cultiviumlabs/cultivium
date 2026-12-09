import type { FertilizerPriceRepository } from "../../../application/fertilizer-prices/fertilizer-price-repository";
import {
  assertValidFertilizerPriceRecord,
  type FertilizerPrice,
} from "../../../domain/fertilizer-prices/fertilizer-price";
import { FERTILIZER_PRICE_INDEX_BY_FERTILIZER, FERTILIZER_PRICE_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type IndexedDbFertilizerPriceRepositoryOptions = {
  referenceRegistry?: PersistedReferenceRegistry;
};

export class IndexedDbFertilizerPriceRepository implements FertilizerPriceRepository {
  private readonly referenceRegistry?: PersistedReferenceRegistry;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbFertilizerPriceRepositoryOptions = {},
  ) {
    this.referenceRegistry = options.referenceRegistry;
  }

  async findById(id: string): Promise<FertilizerPrice | undefined> {
    const transaction = this.db.transaction(FERTILIZER_PRICE_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_PRICE_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : (record as FertilizerPrice);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load fertilizer price", cause);
    }
  }

  async listByFertilizer(fertilizerId: string): Promise<readonly FertilizerPrice[]> {
    const transaction = this.db.transaction(FERTILIZER_PRICE_STORE, "readonly");
    const index = transaction.objectStore(FERTILIZER_PRICE_STORE).index(
      FERTILIZER_PRICE_INDEX_BY_FERTILIZER,
    );
    try {
      const records = await idbRequest(index.getAll(fertilizerId));
      await idbTransactionDone(transaction);
      return records as FertilizerPrice[];
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list fertilizer prices", cause);
    }
  }

  async list(): Promise<readonly FertilizerPrice[]> {
    const transaction = this.db.transaction(FERTILIZER_PRICE_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_PRICE_STORE);
    try {
      const records = await idbRequest(store.getAll());
      await idbTransactionDone(transaction);
      return records as FertilizerPrice[];
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list fertilizer prices", cause);
    }
  }

  async insert(price: FertilizerPrice): Promise<void> {
    assertValidFertilizerPriceRecord(price);
    const transaction = this.db.transaction(FERTILIZER_PRICE_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_PRICE_STORE);
    try {
      await idbRequest(store.add(price));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.trackPrice(price);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert fertilizer price", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(FERTILIZER_PRICE_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_PRICE_STORE);
    try {
      const existing = await idbRequest(store.get(id));
      if (existing === undefined) {
        return;
      }
      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.untrackPrice(existing as FertilizerPrice);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("delete fertilizer price", cause);
    }
  }
}