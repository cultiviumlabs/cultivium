import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../../application/fertilizers/fertilizer-errors";
import type {
  FertilizerReferenceChecker,
  FertilizerRepository,
} from "../../../application/fertilizers/fertilizer-repository";
import {
  assertValidFertilizerRecord,
  type Fertilizer,
} from "../../../domain/fertilizers/fertilizer";
import { FERTILIZER_INDEX_NAME_KEY, FERTILIZER_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  normalizeFertilizerNameKey,
  toFertilizer,
  toPersistedFertilizerRecord,
  type PersistedFertilizerRecord,
} from "./fertilizer-record";

export type IndexedDbFertilizerRepositoryOptions = {
  referenceChecker?: FertilizerReferenceChecker;
};

const noopReferenceChecker: FertilizerReferenceChecker = {
  isFertilizerReferenced: () => false,
};

function isConstraintError(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === "ConstraintError";
}

export class IndexedDbFertilizerRepository implements FertilizerRepository {
  private readonly referenceChecker: FertilizerReferenceChecker;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbFertilizerRepositoryOptions = {},
  ) {
    this.referenceChecker = options.referenceChecker ?? noopReferenceChecker;
  }

  async findById(id: string): Promise<Fertilizer | undefined> {
    const transaction = this.db.transaction(FERTILIZER_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : toFertilizer(record as PersistedFertilizerRecord);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load fertilizer", cause);
    }
  }

  async list(): Promise<readonly Fertilizer[]> {
    const transaction = this.db.transaction(FERTILIZER_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_STORE);
    try {
      const records = await idbRequest(store.getAll());
      await idbTransactionDone(transaction);
      return (records as PersistedFertilizerRecord[]).map(toFertilizer);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list fertilizers", cause);
    }
  }

  async insert(fertilizer: Fertilizer): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    const transaction = this.db.transaction(FERTILIZER_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_STORE);

    try {
      const existing = await idbRequest(store.get(fertilizer.id));
      if (existing !== undefined) {
        throw new ApplicationError(
          FertilizerApplicationErrorCode.PERSIST_CONFLICT,
          "A fertilizer with this identifier already exists.",
        );
      }

      await this.assertNameUniquenessInTransaction(store, fertilizer);
      await idbRequest(store.add(toPersistedFertilizerRecord(fertilizer)));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      this.rethrowConflict(cause);
      throw wrapIndexedDbFailure("insert fertilizer", cause);
    }
  }

  async replace(fertilizer: Fertilizer): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    const transaction = this.db.transaction(FERTILIZER_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_STORE);

    try {
      const existing = await idbRequest(store.get(fertilizer.id));
      if (existing === undefined) {
        throw new ApplicationError(
          FertilizerApplicationErrorCode.NOT_FOUND,
          "Fertilizer was not found.",
        );
      }

      await this.assertNameUniquenessInTransaction(store, fertilizer);
      await idbRequest(store.put(toPersistedFertilizerRecord(fertilizer)));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      this.rethrowConflict(cause);
      throw wrapIndexedDbFailure("update fertilizer", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(FERTILIZER_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_STORE);

    try {
      const existing = await idbRequest(store.get(id));
      if (existing === undefined) {
        throw new ApplicationError(
          FertilizerApplicationErrorCode.NOT_FOUND,
          "Fertilizer was not found.",
        );
      }

      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("delete fertilizer", cause);
    }
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    const transaction = this.db.transaction(FERTILIZER_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_STORE);
    const index = store.index(FERTILIZER_INDEX_NAME_KEY);

    try {
      const record = await idbRequest(index.get(normalizeFertilizerNameKey(name)));
      await idbTransactionDone(transaction);
      if (record === undefined) {
        return false;
      }
      const fertilizer = toFertilizer(record as PersistedFertilizerRecord);
      return excludeId === undefined || fertilizer.id !== excludeId;
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("check fertilizer name uniqueness", cause);
    }
  }

  async hasReferences(id: string): Promise<boolean> {
    return this.referenceChecker.isFertilizerReferenced(id);
  }

  private rethrowConflict(cause: unknown): void {
    if (isConstraintError(cause)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.PERSIST_CONFLICT,
        "A fertilizer with this name already exists.",
      );
    }
    if (cause instanceof ApplicationError) {
      throw cause;
    }
  }

  private async assertNameUniquenessInTransaction(
    store: IDBObjectStore,
    fertilizer: Fertilizer,
  ): Promise<void> {
    const index = store.index(FERTILIZER_INDEX_NAME_KEY);
    const record = await idbRequest(index.get(normalizeFertilizerNameKey(fertilizer.name)));
    if (
      record !== undefined &&
      (record as PersistedFertilizerRecord).id !== fertilizer.id
    ) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.PERSIST_CONFLICT,
        "A fertilizer with this name already exists.",
      );
    }
  }
}