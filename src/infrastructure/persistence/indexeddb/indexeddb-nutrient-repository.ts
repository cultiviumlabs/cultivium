import { ApplicationError } from "../../../application/shared/application-error";
import type {
  NutrientReferenceChecker,
  NutrientRepository,
} from "../../../application/nutrients/nutrient-repository";
import { NutrientApplicationErrorCode } from "../../../application/nutrients/nutrient-errors";
import { assertValidNutrientRecord, type Nutrient } from "../../../domain/nutrients/nutrient";
import {
  NUTRIENT_INDEX_NAME_KEY,
  NUTRIENT_INDEX_SYMBOL_KEY,
  NUTRIENT_STORE,
} from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  normalizeNutrientNameKey,
  normalizeNutrientSymbolKey,
  type PersistedNutrientRecord,
  toNutrient,
  toPersistedNutrientRecord,
} from "./nutrient-record";

export type IndexedDbNutrientRepositoryOptions = {
  referenceChecker?: NutrientReferenceChecker;
};

const noopReferenceChecker: NutrientReferenceChecker = {
  isNutrientReferenced: () => false,
};

function isConstraintError(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === "ConstraintError";
}

export class IndexedDbNutrientRepository implements NutrientRepository {
  private readonly referenceChecker: NutrientReferenceChecker;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbNutrientRepositoryOptions = {},
  ) {
    this.referenceChecker = options.referenceChecker ?? noopReferenceChecker;
  }

  async findById(id: string): Promise<Nutrient | undefined> {
    const transaction = this.db.transaction(NUTRIENT_STORE, "readonly");
    const store = transaction.objectStore(NUTRIENT_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : toNutrient(record as PersistedNutrientRecord);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load nutrient", cause);
    }
  }

  async list(): Promise<readonly Nutrient[]> {
    const transaction = this.db.transaction(NUTRIENT_STORE, "readonly");
    const store = transaction.objectStore(NUTRIENT_STORE);
    try {
      const records = await idbRequest(store.getAll());
      await idbTransactionDone(transaction);
      return (records as PersistedNutrientRecord[]).map(toNutrient);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list nutrients", cause);
    }
  }

  async insert(nutrient: Nutrient): Promise<void> {
    assertValidNutrientRecord(nutrient);
    const transaction = this.db.transaction(NUTRIENT_STORE, "readwrite");
    const store = transaction.objectStore(NUTRIENT_STORE);

    try {
      const existing = await idbRequest(store.get(nutrient.id));
      if (existing !== undefined) {
        throw new ApplicationError(
          NutrientApplicationErrorCode.PERSIST_CONFLICT,
          "A nutrient with this identifier already exists.",
        );
      }

      await this.assertUniquenessInTransaction(store, nutrient);
      await idbRequest(store.add(toPersistedNutrientRecord(nutrient)));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      this.rethrowConflict(cause);
      throw wrapIndexedDbFailure("insert nutrient", cause);
    }
  }

  async replace(nutrient: Nutrient): Promise<void> {
    assertValidNutrientRecord(nutrient);
    const transaction = this.db.transaction(NUTRIENT_STORE, "readwrite");
    const store = transaction.objectStore(NUTRIENT_STORE);

    try {
      const existing = await idbRequest(store.get(nutrient.id));
      if (existing === undefined) {
        throw new ApplicationError(
          NutrientApplicationErrorCode.NOT_FOUND,
          "Nutrient was not found.",
        );
      }

      await this.assertUniquenessInTransaction(store, nutrient);
      await idbRequest(store.put(toPersistedNutrientRecord(nutrient)));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      this.rethrowConflict(cause);
      throw wrapIndexedDbFailure("update nutrient", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(NUTRIENT_STORE, "readwrite");
    const store = transaction.objectStore(NUTRIENT_STORE);

    try {
      const existing = await idbRequest(store.get(id));
      if (existing === undefined) {
        throw new ApplicationError(
          NutrientApplicationErrorCode.NOT_FOUND,
          "Nutrient was not found.",
        );
      }

      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("delete nutrient", cause);
    }
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    const transaction = this.db.transaction(NUTRIENT_STORE, "readonly");
    const store = transaction.objectStore(NUTRIENT_STORE);
    const index = store.index(NUTRIENT_INDEX_NAME_KEY);

    try {
      const record = await idbRequest(index.get(normalizeNutrientNameKey(name)));
      await idbTransactionDone(transaction);
      if (record === undefined) {
        return false;
      }
      const nutrient = toNutrient(record as PersistedNutrientRecord);
      return excludeId === undefined || nutrient.id !== excludeId;
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("check name uniqueness", cause);
    }
  }

  async isSymbolTaken(symbol: string, excludeId?: string): Promise<boolean> {
    const transaction = this.db.transaction(NUTRIENT_STORE, "readonly");
    const store = transaction.objectStore(NUTRIENT_STORE);
    const index = store.index(NUTRIENT_INDEX_SYMBOL_KEY);

    try {
      const record = await idbRequest(index.get(normalizeNutrientSymbolKey(symbol)));
      await idbTransactionDone(transaction);
      if (record === undefined) {
        return false;
      }
      const nutrient = toNutrient(record as PersistedNutrientRecord);
      return excludeId === undefined || nutrient.id !== excludeId;
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("check symbol uniqueness", cause);
    }
  }

  async hasReferences(id: string): Promise<boolean> {
    return this.referenceChecker.isNutrientReferenced(id);
  }

  private rethrowConflict(cause: unknown): void {
    if (isConstraintError(cause)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with the same name or chemical symbol already exists.",
      );
    }
    if (cause instanceof ApplicationError) {
      throw cause;
    }
  }

  private async assertUniquenessInTransaction(
    store: IDBObjectStore,
    nutrient: Nutrient,
  ): Promise<void> {
    const nameIndex = store.index(NUTRIENT_INDEX_NAME_KEY);
    const symbolIndex = store.index(NUTRIENT_INDEX_SYMBOL_KEY);

    const nameRecord = await idbRequest(
      nameIndex.get(normalizeNutrientNameKey(nutrient.name)),
    );
    if (
      nameRecord !== undefined &&
      (nameRecord as PersistedNutrientRecord).id !== nutrient.id
    ) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this name already exists.",
      );
    }

    const symbolRecord = await idbRequest(
      symbolIndex.get(normalizeNutrientSymbolKey(nutrient.symbol)),
    );
    if (
      symbolRecord !== undefined &&
      (symbolRecord as PersistedNutrientRecord).id !== nutrient.id
    ) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this chemical symbol already exists.",
      );
    }
  }
}