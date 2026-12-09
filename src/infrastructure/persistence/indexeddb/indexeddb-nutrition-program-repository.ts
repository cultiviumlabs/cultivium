import type { NutritionProgramRepository } from "../../../application/nutrition-programs/nutrition-program-repository";
import { normalizeFertilizerDisplayOrderIds } from "../../../domain/nutrition-programs/fertilizer-display-order";
import {
  assertValidNutritionProgramRecord,
  type NutritionProgram,
} from "../../../domain/nutrition-programs/nutrition-program";
import {
  DEFAULT_PROGRAM_REFERENCE_VOLUME,
  DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
} from "../../../domain/nutrition-programs/program-defaults";
import { NUTRITION_PROGRAM_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";

function normalizeNutritionProgramRecord(record: NutritionProgram): NutritionProgram {
  let fertilizerDisplayOrderIds: readonly string[] | undefined;
  try {
    fertilizerDisplayOrderIds = normalizeFertilizerDisplayOrderIds(record.fertilizerDisplayOrderIds);
  } catch {
    fertilizerDisplayOrderIds = undefined;
  }
  const base: NutritionProgram = {
    ...record,
    referenceVolume:
      Number.isFinite(record.referenceVolume) && record.referenceVolume > 0
        ? record.referenceVolume
        : DEFAULT_PROGRAM_REFERENCE_VOLUME,
    referenceVolumeUnit: record.referenceVolumeUnit ?? DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
  };
  const { fertilizerDisplayOrderIds: _ignored, ...withoutOrder } = base;
  return fertilizerDisplayOrderIds === undefined
    ? withoutOrder
    : { ...withoutOrder, fertilizerDisplayOrderIds };
}

export class IndexedDbNutritionProgramRepository implements NutritionProgramRepository {
  constructor(private readonly db: IDBDatabase) {}

  async findById(id: string): Promise<NutritionProgram | undefined> {
    const transaction = this.db.transaction(NUTRITION_PROGRAM_STORE, "readonly");
    const store = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined
        ? undefined
        : normalizeNutritionProgramRecord(record as NutritionProgram);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load nutrition program", cause);
    }
  }

  async list(): Promise<readonly NutritionProgram[]> {
    const transaction = this.db.transaction(NUTRITION_PROGRAM_STORE, "readonly");
    const store = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    try {
      const records = await idbRequest(store.getAll());
      await idbTransactionDone(transaction);
      return (records as NutritionProgram[]).map(normalizeNutritionProgramRecord);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list nutrition programs", cause);
    }
  }

  async insert(program: NutritionProgram): Promise<void> {
    assertValidNutritionProgramRecord(program);
    const transaction = this.db.transaction(NUTRITION_PROGRAM_STORE, "readwrite");
    const store = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    try {
      await idbRequest(store.add(program));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert nutrition program", cause);
    }
  }

  async replace(program: NutritionProgram): Promise<void> {
    assertValidNutritionProgramRecord(program);
    const transaction = this.db.transaction(NUTRITION_PROGRAM_STORE, "readwrite");
    const store = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    try {
      await idbRequest(store.put(program));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("replace nutrition program", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(NUTRITION_PROGRAM_STORE, "readwrite");
    const store = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    try {
      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("remove nutrition program", cause);
    }
  }
}