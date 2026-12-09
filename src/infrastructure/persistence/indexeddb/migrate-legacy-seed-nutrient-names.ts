import { NUTRIENT_SEED_DEFINITIONS } from "../../../domain/nutrients/seed";
import type { Nutrient } from "../../../domain/nutrients/nutrient";
import { namesMatch, symbolsMatch } from "../../../domain/shared/text";
import { NUTRIENT_STORE } from "./db-schema";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  normalizeNutrientNameKey,
  type PersistedNutrientRecord,
} from "./nutrient-record";

/**
 * Names originally persisted by the nutrient seed before the English catalog
 * rename. A row is eligible for update only when both its symbol and name still
 * match this legacy pair using domain `symbolsMatch` / `namesMatch`.
 */
export const LEGACY_SEED_NUTRIENT_NAMES = [
  { symbol: "N", name: "Nitrogênio" },
  { symbol: "P", name: "Fósforo" },
  { symbol: "K", name: "Potássio" },
  { symbol: "Ca", name: "Cálcio" },
  { symbol: "Mg", name: "Magnésio" },
  { symbol: "S", name: "Enxofre" },
  { symbol: "Fe", name: "Ferro" },
  { symbol: "Mn", name: "Manganês" },
  { symbol: "Zn", name: "Zinco" },
  { symbol: "B", name: "Boro" },
  { symbol: "Cu", name: "Cobre" },
  { symbol: "Co", name: "Cobalto" },
  { symbol: "Mo", name: "Molibdênio" },
  { symbol: "Cl", name: "Cloro" },
  { symbol: "Si", name: "Silício" },
  { symbol: "Na", name: "Sódio" },
] as const;

export type LegacySeedNameUpdate = {
  readonly id: string;
  readonly nextName: string;
};

type NamedNutrient = Pick<Nutrient, "id" | "name" | "symbol">;

export function planLegacySeedNutrientNameUpdates(
  records: readonly NamedNutrient[],
): readonly LegacySeedNameUpdate[] {
  const working = records.map((record) => ({ ...record }));
  const updates: LegacySeedNameUpdate[] = [];

  for (const legacy of LEGACY_SEED_NUTRIENT_NAMES) {
    const definition = NUTRIENT_SEED_DEFINITIONS.find((item) => item.symbol === legacy.symbol);
    if (definition === undefined) {
      continue;
    }

    const matches = working.filter(
      (record) =>
        symbolsMatch(record.symbol, legacy.symbol) && namesMatch(record.name, legacy.name),
    );
    if (matches.length !== 1) {
      continue;
    }

    const target = matches[0];
    if (target === undefined || target.name === definition.name) {
      continue;
    }

    const nameTaken = working.some(
      (record) => record.id !== target.id && namesMatch(record.name, definition.name),
    );
    if (nameTaken) {
      continue;
    }

    updates.push({ id: target.id, nextName: definition.name });
    target.name = definition.name;
  }

  return updates;
}

const migrateLocks = new Map<string, Promise<void>>();

export type MigrateLegacySeedNutrientNamesOptions = {
  readonly lockKey?: string;
};

export async function migrateLegacySeedNutrientNames(
  db: IDBDatabase,
  options: MigrateLegacySeedNutrientNamesOptions = {},
): Promise<void> {
  const lockKey = options.lockKey ?? "default";
  const inFlight = migrateLocks.get(lockKey);
  if (inFlight !== undefined) {
    await inFlight;
    return;
  }

  const run = applyLegacySeedNutrientNameUpdates(db);
  migrateLocks.set(lockKey, run);
  try {
    await run;
  } finally {
    if (migrateLocks.get(lockKey) === run) {
      migrateLocks.delete(lockKey);
    }
  }
}

async function applyLegacySeedNutrientNameUpdates(db: IDBDatabase): Promise<void> {
  const transaction = db.transaction(NUTRIENT_STORE, "readwrite");
  const store = transaction.objectStore(NUTRIENT_STORE);

  try {
    const records = [...((await idbRequest(store.getAll())) as PersistedNutrientRecord[])];
    const updates = planLegacySeedNutrientNameUpdates(records);
    if (updates.length === 0) {
      await idbTransactionDone(transaction);
      return;
    }

    const byId = new Map(records.map((record) => [record.id, record]));
    for (const update of updates) {
      const current = byId.get(update.id);
      if (current === undefined) {
        continue;
      }
      const nextRecord: PersistedNutrientRecord = {
        ...current,
        name: update.nextName,
        nameKey: normalizeNutrientNameKey(update.nextName),
      };
      await idbRequest(store.put(nextRecord));
      byId.set(update.id, nextRecord);
    }

    await idbTransactionDone(transaction);
  } catch (cause) {
    transaction.abort();
    throw cause;
  }
}
