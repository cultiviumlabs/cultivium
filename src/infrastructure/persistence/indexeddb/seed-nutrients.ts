import { NUTRIENT_SEED_DEFINITIONS, createNutrientSeed } from "../../../domain/nutrients/seed";
import { createNutrient, type NutrientDependencies } from "../../../domain/nutrients/nutrient";
import { symbolsMatch } from "../../../domain/shared/text";
import { NUTRIENT_STORE } from "./db-schema";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  type PersistedNutrientRecord,
  toNutrient,
  toPersistedNutrientRecord,
} from "./nutrient-record";

const seedLocks = new Map<string, Promise<void>>();

async function nutrientCount(db: IDBDatabase): Promise<number> {
  const transaction = db.transaction(NUTRIENT_STORE, "readonly");
  const store = transaction.objectStore(NUTRIENT_STORE);
  const count = await idbRequest(store.count());
  await idbTransactionDone(transaction);
  return count;
}

async function insertSeedBatch(
  db: IDBDatabase,
  seedDependencies: Partial<NutrientDependencies>,
): Promise<void> {
  const transaction = db.transaction(NUTRIENT_STORE, "readwrite");
  const store = transaction.objectStore(NUTRIENT_STORE);

  try {
    const count = await idbRequest(store.count());
    if (count > 0) {
      await idbTransactionDone(transaction);
      return;
    }

    const seed = createNutrientSeed(seedDependencies);
    for (const nutrient of seed) {
      await idbRequest(store.add(toPersistedNutrientRecord(nutrient)));
    }
    await idbTransactionDone(transaction);
  } catch (cause) {
    transaction.abort();
    throw cause;
  }
}

async function backfillMissingNormativeSeedNutrients(
  db: IDBDatabase,
  seedDependencies: Partial<NutrientDependencies>,
): Promise<void> {
  const transaction = db.transaction(NUTRIENT_STORE, "readwrite");
  const store = transaction.objectStore(NUTRIENT_STORE);

  try {
    const records = (await idbRequest(store.getAll())) as PersistedNutrientRecord[];
    const catalog = records.map(toNutrient);
    const missingDefinitions = NUTRIENT_SEED_DEFINITIONS.filter(
      (definition) =>
        !catalog.some((nutrient) => symbolsMatch(nutrient.symbol, definition.symbol)),
    );

    if (missingDefinitions.length === 0) {
      await idbTransactionDone(transaction);
      return;
    }

    for (const definition of missingDefinitions) {
      const nutrient = createNutrient(
        {
          name: definition.name,
          symbol: definition.symbol,
          category: definition.category,
        },
        catalog,
        {
          ...seedDependencies,
          createId: () => definition.id,
        },
      );
      await idbRequest(store.add(toPersistedNutrientRecord(nutrient)));
      catalog.push(nutrient);
    }
    await idbTransactionDone(transaction);
  } catch (cause) {
    transaction.abort();
    throw cause;
  }
}

export type EnsureNutrientSeedOptions = {
  readonly lockKey?: string;
  readonly seedDependencies?: Partial<NutrientDependencies>;
};

export async function ensureNutrientSeed(
  db: IDBDatabase,
  options: EnsureNutrientSeedOptions = {},
): Promise<void> {
  const lockKey = options.lockKey ?? "default";
  const inFlight = seedLocks.get(lockKey);
  if (inFlight !== undefined) {
    await inFlight;
    return;
  }

  const seedDependencies = options.seedDependencies ?? {};
  const run = (async () => {
    if ((await nutrientCount(db)) === 0) {
      await insertSeedBatch(db, seedDependencies);
    }
    await backfillMissingNormativeSeedNutrients(db, seedDependencies);
  })();

  seedLocks.set(lockKey, run);
  try {
    await run;
  } finally {
    if (seedLocks.get(lockKey) === run) {
      seedLocks.delete(lockKey);
    }
  }
}