import type { WeekRepository } from "../../../application/nutrition-programs/week-repository";
import { assertValidWeekRecord, type Week } from "../../../domain/nutrition-programs/week";
import { WEEK_INDEX_BY_PROGRAM, WEEK_STORE } from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";

export class IndexedDbWeekRepository implements WeekRepository {
  constructor(private readonly db: IDBDatabase) {}

  async findById(id: string): Promise<Week | undefined> {
    const transaction = this.db.transaction(WEEK_STORE, "readonly");
    const store = transaction.objectStore(WEEK_STORE);
    try {
      const record = await idbRequest(store.get(id));
      await idbTransactionDone(transaction);
      return record === undefined ? undefined : (record as Week);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("load week", cause);
    }
  }

  async listByProgram(programId: string): Promise<readonly Week[]> {
    const transaction = this.db.transaction(WEEK_STORE, "readonly");
    const index = transaction.objectStore(WEEK_STORE).index(WEEK_INDEX_BY_PROGRAM);
    try {
      const records = await idbRequest(index.getAll(programId));
      await idbTransactionDone(transaction);
      return records as Week[];
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("list weeks by program", cause);
    }
  }

  async insert(week: Week): Promise<void> {
    assertValidWeekRecord(week);
    const transaction = this.db.transaction(WEEK_STORE, "readwrite");
    const store = transaction.objectStore(WEEK_STORE);
    try {
      await idbRequest(store.add(week));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("insert week", cause);
    }
  }

  async update(week: Week): Promise<void> {
    assertValidWeekRecord(week);
    const transaction = this.db.transaction(WEEK_STORE, "readwrite");
    const store = transaction.objectStore(WEEK_STORE);
    try {
      await idbRequest(store.put(week));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("update week", cause);
    }
  }

  async remove(id: string): Promise<void> {
    const transaction = this.db.transaction(WEEK_STORE, "readwrite");
    const store = transaction.objectStore(WEEK_STORE);
    try {
      await idbRequest(store.delete(id));
      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("remove week", cause);
    }
  }
}