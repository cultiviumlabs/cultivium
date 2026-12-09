import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../../../application/fertilizer-compositions/fertilizer-composition-errors";
import type { FertilizerCompositionRepository } from "../../../application/fertilizer-compositions/fertilizer-composition-repository";
import {
  assertValidFertilizerCompositionRecord,
  type FertilizerComposition,
} from "../../../domain/fertilizer-compositions/fertilizer-composition";
import {
  FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER,
  FERTILIZER_COMPOSITION_INDEX_PAIR_KEY,
  FERTILIZER_COMPOSITION_STORE,
} from "./db-schema";
import {
  fertilizerNutrientPairKey,
  toFertilizerComposition,
  toPersistedFertilizerCompositionRecord,
  type PersistedFertilizerCompositionRecord,
} from "./fertilizer-composition-record";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type IndexedDbFertilizerCompositionRepositoryOptions = {
  referenceRegistry?: PersistedReferenceRegistry;
};

function isConstraintError(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === "ConstraintError";
}

export class IndexedDbFertilizerCompositionRepository implements FertilizerCompositionRepository {
  private readonly referenceRegistry?: PersistedReferenceRegistry;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbFertilizerCompositionRepositoryOptions = {},
  ) {
    this.referenceRegistry = options.referenceRegistry;
  }

  async findById(id: string): Promise<FertilizerComposition | undefined> {
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined
        ? undefined
        : toFertilizerComposition(record as PersistedFertilizerCompositionRecord);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load fertilizer composition", cause);
    }
  }

  async findByFertilizerId(fertilizerId: string): Promise<readonly FertilizerComposition[]> {
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);
    const index = store.index(FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER);

    try {
      const records = await idbRequest(index.getAll(fertilizerId));
      await idbTransactionDone(transaction);
      return (records as PersistedFertilizerCompositionRecord[]).map(toFertilizerComposition);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list fertilizer compositions", cause);
    }
  }

  async findByFertilizerAndNutrient(
    fertilizerId: string,
    nutrientId: string,
  ): Promise<FertilizerComposition | undefined> {
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readonly");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);
    const index = store.index(FERTILIZER_COMPOSITION_INDEX_PAIR_KEY);

    try {
      const record = await idbRequest(index.get(fertilizerNutrientPairKey(fertilizerId, nutrientId)));
      await idbTransactionDone(transaction);
      return record === undefined
        ? undefined
        : toFertilizerComposition(record as PersistedFertilizerCompositionRecord);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("find fertilizer composition by pair", cause);
    }
  }

  async insert(composition: FertilizerComposition): Promise<void> {
    assertValidFertilizerCompositionRecord(composition);
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);

    try {
      const existing = await idbRequest(store.get(composition.id));
      if (existing !== undefined) {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
          "A composition declaration with this identifier already exists.",
        );
      }

      await this.assertPairUniqueInTransaction(store, composition);
      await idbRequest(store.add(toPersistedFertilizerCompositionRecord(composition)));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.trackComposition(composition);
    } catch (cause) {
      transaction.abort();
      this.rethrowConflict(cause);
      throw wrapIndexedDbFailure("insert fertilizer composition", cause);
    }
  }

  async replace(composition: FertilizerComposition): Promise<void> {
    assertValidFertilizerCompositionRecord(composition);
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);

    try {
      const existing = await idbRequest(store.get(composition.id));
      if (existing === undefined) {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.NOT_FOUND,
          "Composition declaration was not found.",
        );
      }

      await idbRequest(store.put(toPersistedFertilizerCompositionRecord(composition)));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("update fertilizer composition", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(FERTILIZER_COMPOSITION_STORE, "readwrite");
    const store = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);

    try {
      const existing = await idbRequest(store.get(id));
      if (existing === undefined) {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.NOT_FOUND,
          "Composition declaration was not found.",
        );
      }

      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
      this.referenceRegistry?.untrackComposition(
        toFertilizerComposition(existing as PersistedFertilizerCompositionRecord),
      );
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("delete fertilizer composition", cause);
    }
  }

  private rethrowConflict(cause: unknown): void {
    if (isConstraintError(cause)) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
        "This fertilizer already has a composition declaration for this nutrient.",
      );
    }
    if (cause instanceof ApplicationError) {
      throw cause;
    }
  }

  private async assertPairUniqueInTransaction(
    store: IDBObjectStore,
    composition: FertilizerComposition,
  ): Promise<void> {
    const pairIndex = store.index(FERTILIZER_COMPOSITION_INDEX_PAIR_KEY);
    const pairRecord = await idbRequest(
      pairIndex.get(fertilizerNutrientPairKey(composition.fertilizerId, composition.nutrientId)),
    );
    if (pairRecord !== undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
        "This fertilizer already has a composition declaration for this nutrient.",
      );
    }
  }
}