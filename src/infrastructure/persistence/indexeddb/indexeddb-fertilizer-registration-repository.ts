import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../../../application/fertilizer-compositions/fertilizer-composition-errors";
import { FertilizerApplicationErrorCode } from "../../../application/fertilizers/fertilizer-errors";
import type {
  FertilizerCompositionSyncMutation,
  FertilizerRegistrationRepository,
} from "../../../application/fertilizers/fertilizer-registration-repository";
import {
  assertValidFertilizerCompositionRecord,
  type FertilizerComposition,
} from "../../../domain/fertilizer-compositions/fertilizer-composition";
import {
  assertValidFertilizerRecord,
  type Fertilizer,
} from "../../../domain/fertilizers/fertilizer";
import {
  FERTILIZER_COMPOSITION_INDEX_PAIR_KEY,
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_INDEX_NAME_KEY,
  FERTILIZER_STORE,
} from "./db-schema";
import {
  fertilizerNutrientPairKey,
  toFertilizerComposition,
  toPersistedFertilizerCompositionRecord,
  type PersistedFertilizerCompositionRecord,
} from "./fertilizer-composition-record";
import {
  normalizeFertilizerNameKey,
  toPersistedFertilizerRecord,
  type PersistedFertilizerRecord,
} from "./fertilizer-record";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type IndexedDbFertilizerRegistrationRepositoryOptions = {
  readonly referenceRegistry?: PersistedReferenceRegistry;
};

function isConstraintError(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === "ConstraintError";
}

export class IndexedDbFertilizerRegistrationRepository implements FertilizerRegistrationRepository {
  private readonly referenceRegistry?: PersistedReferenceRegistry;

  constructor(
    private readonly db: IDBDatabase,
    options: IndexedDbFertilizerRegistrationRepositoryOptions = {},
  ) {
    this.referenceRegistry = options.referenceRegistry;
  }

  async register(
    fertilizer: Fertilizer,
    compositions: readonly FertilizerComposition[],
  ): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    for (const composition of compositions) {
      assertValidFertilizerCompositionRecord(composition);
    }

    const transaction = this.db.transaction(
      [FERTILIZER_STORE, FERTILIZER_COMPOSITION_STORE],
      "readwrite",
    );
    const fertilizerStore = transaction.objectStore(FERTILIZER_STORE);
    const compositionStore = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);

    try {
      const existingFertilizer = await idbRequest(fertilizerStore.get(fertilizer.id));
      if (existingFertilizer !== undefined) {
        throw new ApplicationError(
          FertilizerApplicationErrorCode.PERSIST_CONFLICT,
          "A fertilizer with this identifier already exists.",
        );
      }

      await this.assertFertilizerNameUniqueness(fertilizerStore, fertilizer);

      for (const composition of compositions) {
        await this.assertCompositionCanBeInserted(compositionStore, composition);
      }

      await idbRequest(fertilizerStore.add(toPersistedFertilizerRecord(fertilizer)));
      for (const composition of compositions) {
        await idbRequest(compositionStore.add(toPersistedFertilizerCompositionRecord(composition)));
      }

      await idbTransactionDone(transaction);
      for (const composition of compositions) {
        this.referenceRegistry?.trackComposition(composition);
      }
    } catch (cause) {
      transaction.abort();
      this.rethrowKnownApplicationError(cause);
      throw wrapIndexedDbFailure("register fertilizer with compositions", cause);
    }
  }

  async syncUpdate(
    fertilizer: Fertilizer,
    previous: Fertilizer,
    mutations: FertilizerCompositionSyncMutation,
  ): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    for (const composition of mutations.add) {
      assertValidFertilizerCompositionRecord(composition);
    }
    for (const composition of mutations.update) {
      assertValidFertilizerCompositionRecord(composition);
    }

    const transaction = this.db.transaction(
      [FERTILIZER_STORE, FERTILIZER_COMPOSITION_STORE],
      "readwrite",
    );
    const fertilizerStore = transaction.objectStore(FERTILIZER_STORE);
    const compositionStore = transaction.objectStore(FERTILIZER_COMPOSITION_STORE);

    const removedCompositions: FertilizerComposition[] = [];

    try {
      const persisted = await idbRequest(fertilizerStore.get(fertilizer.id));
      if (persisted === undefined) {
        throw new ApplicationError(
          FertilizerApplicationErrorCode.NOT_FOUND,
          "Fertilizer was not found.",
        );
      }

      if (fertilizer !== previous) {
        await this.assertFertilizerNameUniqueness(fertilizerStore, fertilizer);
      }

      for (const compositionId of mutations.remove) {
        const record = await idbRequest(compositionStore.get(compositionId));
        if (record === undefined) {
          throw new ApplicationError(
            FertilizerCompositionApplicationErrorCode.NOT_FOUND,
            "Composition declaration was not found.",
          );
        }
        removedCompositions.push(
          toFertilizerComposition(record as PersistedFertilizerCompositionRecord),
        );
        await idbRequest(compositionStore.delete(compositionId));
      }

      for (const composition of mutations.update) {
        const record = await idbRequest(compositionStore.get(composition.id));
        if (record === undefined) {
          throw new ApplicationError(
            FertilizerCompositionApplicationErrorCode.NOT_FOUND,
            "Composition declaration was not found.",
          );
        }
        await idbRequest(
          compositionStore.put(toPersistedFertilizerCompositionRecord(composition)),
        );
      }

      for (const composition of mutations.add) {
        await this.assertCompositionCanBeInserted(compositionStore, composition);
        await idbRequest(compositionStore.add(toPersistedFertilizerCompositionRecord(composition)));
      }

      if (fertilizer !== previous) {
        await idbRequest(fertilizerStore.put(toPersistedFertilizerRecord(fertilizer)));
      }

      await idbTransactionDone(transaction);

      for (const composition of removedCompositions) {
        this.referenceRegistry?.untrackComposition(composition);
      }
      for (const composition of mutations.add) {
        this.referenceRegistry?.trackComposition(composition);
      }
    } catch (cause) {
      transaction.abort();
      this.rethrowKnownApplicationError(cause);
      if (cause instanceof ApplicationError) {
        throw cause;
      }
      throw wrapIndexedDbFailure("sync fertilizer with compositions", cause);
    }
  }

  private rethrowKnownApplicationError(cause: unknown): void {
    if (cause instanceof ApplicationError) {
      throw cause;
    }
    if (isConstraintError(cause)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.PERSIST_CONFLICT,
        "A fertilizer with this name already exists.",
      );
    }
  }

  private async assertFertilizerNameUniqueness(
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

  private async assertCompositionCanBeInserted(
    store: IDBObjectStore,
    composition: FertilizerComposition,
  ): Promise<void> {
    const existing = await idbRequest(store.get(composition.id));
    if (existing !== undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
        "A composition declaration with this identifier already exists.",
      );
    }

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