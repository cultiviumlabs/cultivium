import type { FertilizerComposition } from "../../../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../../../domain/fertilizers/fertilizer";
import type { FertilizerPrice } from "../../../../domain/fertilizer-prices/fertilizer-price";
import { generateUuidV4 } from "../../../../domain/shared/uuid";
import {
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_PRICE_STORE,
  FERTILIZER_STORE,
  NUTRITION_PROGRAM_STORE,
  NUTRITION_TABLE_ROW_STORE,
  NUTRITION_TABLE_STORE,
} from "../db-schema";
import {
  toFertilizerComposition,
  type PersistedFertilizerCompositionRecord,
} from "../fertilizer-composition-record";
import { toFertilizer, type PersistedFertilizerRecord } from "../fertilizer-record";
import { idbRequest, idbTransactionDone } from "../idb-promises";
import {
  toLegacyPersistedNutritionTable,
  toLegacyPersistedNutritionTableRow,
  type LegacyPersistedNutritionTable,
  type LegacyPersistedNutritionTableRow,
} from "./legacy-persisted-nutrition-table";
import type { PersistedReferenceRegistry } from "../persisted-reference-registry";
import { migrateLegacyNutritionTablesToP1 } from "./legacy-nutrition-tables-to-p1";
import type { MigrationIssue } from "./legacy-nutrition-tables-validation";
import { persistP1MigrationBundle } from "./persist-p1-migration-bundle";

export type LegacyNutritionTablesMigrationStatus =
  | { readonly kind: "skipped"; readonly reason: "no_legacy_rows" | "already_migrated" }
  | { readonly kind: "blocked"; readonly issues: readonly MigrationIssue[] }
  | {
      readonly kind: "awaiting_confirmation";
      readonly warnings: readonly MigrationIssue[];
      readonly programCount: number;
      readonly dosageCount: number;
    }
  | {
      readonly kind: "migrated";
      readonly warnings: readonly MigrationIssue[];
      readonly programCount: number;
      readonly dosageCount: number;
    };

type LegacyMigrationPlan =
  | { readonly kind: "skipped"; readonly reason: "no_legacy_rows" | "already_migrated" }
  | { readonly kind: "blocked"; readonly issues: readonly MigrationIssue[] }
  | {
      readonly kind: "ready";
      readonly warnings: readonly MigrationIssue[];
      readonly programCount: number;
      readonly dosageCount: number;
      readonly bundle: Parameters<typeof persistP1MigrationBundle>[1];
    };

async function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  const transaction = db.transaction(storeName, "readonly");
  const store = transaction.objectStore(storeName);
  const records = await idbRequest(store.getAll());
  await idbTransactionDone(transaction);
  return records as T[];
}

async function planLegacyNutritionTablesMigration(
  db: IDBDatabase,
  options: {
    readonly migrationInstant?: Date;
  } = {},
): Promise<LegacyMigrationPlan> {
  if (!db.objectStoreNames.contains(NUTRITION_TABLE_ROW_STORE)) {
    return { kind: "skipped", reason: "no_legacy_rows" };
  }

  const rowRecords = await readAllFromStore(db, NUTRITION_TABLE_ROW_STORE);
  if (rowRecords.length === 0) {
    return { kind: "skipped", reason: "no_legacy_rows" };
  }

  if (db.objectStoreNames.contains(NUTRITION_PROGRAM_STORE)) {
    const programs = await readAllFromStore(db, NUTRITION_PROGRAM_STORE);
    if (programs.length > 0) {
      return { kind: "skipped", reason: "already_migrated" };
    }
  }

  const tableRecords = (await readAllFromStore(db, NUTRITION_TABLE_STORE)).map((record) =>
    toLegacyPersistedNutritionTable(record as LegacyPersistedNutritionTable),
  );
  const rows = rowRecords.map((record) =>
    toLegacyPersistedNutritionTableRow(record as LegacyPersistedNutritionTableRow),
  );

  const fertilizerRecords = (await readAllFromStore(db, FERTILIZER_STORE)).map((record) =>
    toFertilizer(record as PersistedFertilizerRecord),
  );
  const fertilizersById = new Map(fertilizerRecords.map((f) => [f.id, f] as const));

  const compositionRecords = (await readAllFromStore(db, FERTILIZER_COMPOSITION_STORE)).map(
    (record) => toFertilizerComposition(record as PersistedFertilizerCompositionRecord),
  );
  const compositionsByFertilizerId = new Map<string, FertilizerComposition[]>();
  for (const composition of compositionRecords) {
    const list = compositionsByFertilizerId.get(composition.fertilizerId) ?? [];
    list.push(composition);
    compositionsByFertilizerId.set(composition.fertilizerId, list);
  }

  const prices: FertilizerPrice[] = db.objectStoreNames.contains(FERTILIZER_PRICE_STORE)
    ? ((await readAllFromStore(db, FERTILIZER_PRICE_STORE)) as FertilizerPrice[])
    : [];

  const migrationInstant = options.migrationInstant ?? new Date();
  const result = migrateLegacyNutritionTablesToP1({
    tables: tableRecords,
    rows,
    fertilizersById,
    compositionsByFertilizerId,
    prices,
    migrationInstant,
    createId: generateUuidV4,
  });

  if (!result.ok) {
    return { kind: "blocked", issues: result.issues };
  }

  return {
    kind: "ready",
    warnings: result.warnings,
    programCount: result.bundle.programs.length,
    dosageCount: result.bundle.dosages.length,
    bundle: result.bundle,
  };
}

export async function applyLegacyNutritionTablesMigration(
  db: IDBDatabase,
  options: {
    readonly migrationInstant?: Date;
    readonly referenceRegistry?: PersistedReferenceRegistry;
  } = {},
): Promise<LegacyNutritionTablesMigrationStatus> {
  const plan = await planLegacyNutritionTablesMigration(db, options);
  if (plan.kind === "skipped") {
    return plan;
  }
  if (plan.kind === "blocked") {
    return plan;
  }

  await persistP1MigrationBundle(db, plan.bundle, options.referenceRegistry);

  return {
    kind: "migrated",
    warnings: plan.warnings,
    programCount: plan.programCount,
    dosageCount: plan.dosageCount,
  };
}

export async function runLegacyNutritionTablesMigrationIfNeeded(
  db: IDBDatabase,
  options: {
    readonly migrationInstant?: Date;
    readonly referenceRegistry?: PersistedReferenceRegistry;
  } = {},
): Promise<LegacyNutritionTablesMigrationStatus> {
  const plan = await planLegacyNutritionTablesMigration(db, options);
  if (plan.kind === "skipped" || plan.kind === "blocked") {
    return plan;
  }

  if (plan.warnings.length > 0) {
    return {
      kind: "awaiting_confirmation",
      warnings: plan.warnings,
      programCount: plan.programCount,
      dosageCount: plan.dosageCount,
    };
  }

  await persistP1MigrationBundle(db, plan.bundle, options.referenceRegistry);

  return {
    kind: "migrated",
    warnings: plan.warnings,
    programCount: plan.programCount,
    dosageCount: plan.dosageCount,
  };
}