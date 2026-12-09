import type { P1MigrationBundle } from "./legacy-nutrition-tables-to-p1";
import {
  DOSAGE_SNAPSHOT_STORE,
  DOSAGE_STORE,
  NUTRITION_PROGRAM_STORE,
  RECIPE_STORE,
  WEEK_STORE,
} from "../db-schema";
import { wrapIndexedDbFailure } from "../idb-errors";
import { idbRequest, idbTransactionDone } from "../idb-promises";
import type { PersistedReferenceRegistry } from "../persisted-reference-registry";

export async function persistP1MigrationBundle(
  db: IDBDatabase,
  bundle: P1MigrationBundle,
  referenceRegistry?: PersistedReferenceRegistry,
): Promise<void> {
  const storeNames = [
    NUTRITION_PROGRAM_STORE,
    WEEK_STORE,
    RECIPE_STORE,
    DOSAGE_SNAPSHOT_STORE,
    DOSAGE_STORE,
  ];
  const transaction = db.transaction(storeNames, "readwrite");

  try {
    const programStore = transaction.objectStore(NUTRITION_PROGRAM_STORE);
    const weekStore = transaction.objectStore(WEEK_STORE);
    const recipeStore = transaction.objectStore(RECIPE_STORE);
    const snapshotStore = transaction.objectStore(DOSAGE_SNAPSHOT_STORE);
    const dosageStore = transaction.objectStore(DOSAGE_STORE);

    for (const program of bundle.programs) {
      await idbRequest(programStore.put(program));
    }
    for (const week of bundle.weeks) {
      await idbRequest(weekStore.put(week));
    }
    for (const recipe of bundle.recipes) {
      await idbRequest(recipeStore.put(recipe));
    }
    for (const snapshot of bundle.snapshots) {
      await idbRequest(snapshotStore.put(snapshot));
      referenceRegistry?.trackSnapshot(snapshot);
    }
    for (const dosage of bundle.dosages) {
      await idbRequest(dosageStore.put(dosage));
      referenceRegistry?.trackDosage(dosage);
    }

    await idbTransactionDone(transaction);
  } catch (cause) {
    transaction.abort();
    throw wrapIndexedDbFailure("persist P1 migration bundle", cause);
  }
}