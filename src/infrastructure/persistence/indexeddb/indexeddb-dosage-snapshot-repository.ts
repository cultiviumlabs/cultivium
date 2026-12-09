import type { DosageSnapshotRepository } from "../../../application/dosage-snapshots/dosage-snapshot-repository";
import {
  assertValidDosageSnapshotRecord,
  type DosageSnapshot,
} from "../../../domain/dosage-snapshots/dosage-snapshot";
import { DOSAGE_SNAPSHOT_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type IndexedDbDosageSnapshotRepositoryOptions = {
  referenceRegistry?: PersistedReferenceRegistry;
};

export class IndexedDbDosageSnapshotRepository implements DosageSnapshotRepository {
  private readonly referenceRegistry?: PersistedReferenceRegistry;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbDosageSnapshotRepositoryOptions = {},
  ) {
    this.referenceRegistry = options.referenceRegistry;
  }

  async findById(id: string): Promise<DosageSnapshot | undefined> {
    const transaction = this.db.transaction(DOSAGE_SNAPSHOT_STORE, "readonly");
    const store = transaction.objectStore(DOSAGE_SNAPSHOT_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : (record as DosageSnapshot);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load dosage snapshot", cause);
    }
  }

  async insert(snapshot: DosageSnapshot): Promise<void> {
    assertValidDosageSnapshotRecord(snapshot);
    const transaction = this.db.transaction(DOSAGE_SNAPSHOT_STORE, "readwrite");
    const store = transaction.objectStore(DOSAGE_SNAPSHOT_STORE);
    try {
      await idbRequest(store.add(snapshot));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.trackSnapshot(snapshot);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert dosage snapshot", cause);
    }
  }
}