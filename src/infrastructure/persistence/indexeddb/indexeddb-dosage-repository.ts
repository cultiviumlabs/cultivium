import type { DosageRepository } from "../../../application/dosages/dosage-repository";
import { assertValidDosageRecord, type Dosage } from "../../../domain/nutrition-programs/dosage";
import { DOSAGE_INDEX_BY_FERTILIZER, DOSAGE_INDEX_BY_RECIPE, DOSAGE_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type IndexedDbDosageRepositoryOptions = {
  referenceRegistry?: PersistedReferenceRegistry;
};

type LegacyDosageRecord = Dosage & {
  readonly referenceVolume?: number;
  readonly referenceVolumeUnit?: string;
};

function toDosageRecord(record: LegacyDosageRecord): Dosage {
  const { referenceVolume: _rv, referenceVolumeUnit: _rvu, ...dosage } = record;
  return dosage;
}

export class IndexedDbDosageRepository implements DosageRepository {
  private readonly referenceRegistry?: PersistedReferenceRegistry;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbDosageRepositoryOptions = {},
  ) {
    this.referenceRegistry = options.referenceRegistry;
  }

  async findById(id: string): Promise<Dosage | undefined> {
    const transaction = this.db.transaction(DOSAGE_STORE, "readonly");
    const store = transaction.objectStore(DOSAGE_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : toDosageRecord(record);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load dosage", cause);
    }
  }

  async listByRecipe(recipeId: string): Promise<readonly Dosage[]> {
    const transaction = this.db.transaction(DOSAGE_STORE, "readonly");
    const store = transaction.objectStore(DOSAGE_STORE);
    const index = store.index(DOSAGE_INDEX_BY_RECIPE);
    try {
      const records = await idbRequest(index.getAll(recipeId));
      await idbTransactionDone(transaction);
      return (records as Dosage[]).map((record) => toDosageRecord(record));
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list dosages by recipe", cause);
    }
  }

  async listByFertilizer(fertilizerId: string): Promise<readonly Dosage[]> {
    const transaction = this.db.transaction(DOSAGE_STORE, "readonly");
    const store = transaction.objectStore(DOSAGE_STORE);
    const index = store.index(DOSAGE_INDEX_BY_FERTILIZER);
    try {
      const records = await idbRequest(index.getAll(fertilizerId));
      await idbTransactionDone(transaction);
      return (records as Dosage[]).map((record) => toDosageRecord(record));
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list dosages by fertilizer", cause);
    }
  }

  async insert(dosage: Dosage): Promise<void> {
    assertValidDosageRecord(dosage);
    const transaction = this.db.transaction(DOSAGE_STORE, "readwrite");
    const store = transaction.objectStore(DOSAGE_STORE);
    try {
      await idbRequest(store.add(dosage));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.trackDosage(dosage);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert dosage", cause);
    }
  }

  async replace(dosage: Dosage): Promise<void> {
    assertValidDosageRecord(dosage);
    const existing = await this.findById(dosage.id);
    const transaction = this.db.transaction(DOSAGE_STORE, "readwrite");
    const store = transaction.objectStore(DOSAGE_STORE);
    try {
      await idbRequest(store.put(dosage));
      await idbTransactionDone(transaction);
      if (existing !== undefined && existing.fertilizerId !== dosage.fertilizerId) {
        this.referenceRegistry?.untrackDosage(existing);
        this.referenceRegistry?.trackDosage(dosage);
      }
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("replace dosage", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const existing = await this.findById(id);
    const transaction = this.db.transaction(DOSAGE_STORE, "readwrite");
    const store = transaction.objectStore(DOSAGE_STORE);
    try {
      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
      if (existing !== undefined) {
        this.referenceRegistry?.untrackDosage(existing);
      }
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("remove dosage", cause);
    }
  }
}