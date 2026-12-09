import type { CultiviumBackupEnvelope } from "../../../application/local-backup/backup-envelope";
import { createEmptyLocalBackupIds } from "../../../application/local-backup/local-backup-ids";
import type { MergeImportPlan } from "../../../application/local-backup/merge-import-plan";
import { assertPersistedEnvelopeIntegrity } from "../../../application/local-backup/validate-backup-envelope";
import type { BackupDosageRecord, BackupWeekRecord } from "../../../application/local-backup/backup-envelope";
import { sanitizeFertilizerDisplayOrderIdsForCatalog } from "../../../domain/nutrition-programs/fertilizer-display-order";
import type { NutritionProgram } from "../../../domain/nutrition-programs/nutrition-program";
import type { Dosage } from "../../../domain/nutrition-programs/dosage";
import type { Week } from "../../../domain/nutrition-programs/week";
import { toFertilizerComposition, toPersistedFertilizerCompositionRecord } from "./fertilizer-composition-record";
import {
  normalizeFertilizerNameKey,
  toFertilizer,
  toPersistedFertilizerRecord,
} from "./fertilizer-record";
import { toNutrient, toPersistedNutrientRecord } from "./nutrient-record";
import {
  DOSAGE_SNAPSHOT_STORE,
  DOSAGE_STORE,
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_PRICE_STORE,
  FERTILIZER_STORE,
  NUTRIENT_STORE,
  NUTRITION_PROGRAM_STORE,
  RECIPE_STORE,
  WEEK_STORE,
} from "./db-schema";
import { wrapIndexedDbFailure } from "./idb-errors";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";
import { hydrateReferenceRegistryFromDatabase } from "./open-database";

const BACKUP_STORES = [
  NUTRIENT_STORE,
  FERTILIZER_STORE,
  FERTILIZER_COMPOSITION_STORE,
  FERTILIZER_PRICE_STORE,
  NUTRITION_PROGRAM_STORE,
  WEEK_STORE,
  RECIPE_STORE,
  DOSAGE_STORE,
  DOSAGE_SNAPSHOT_STORE,
] as const;

function toBackupFertilizer(record: ReturnType<typeof toFertilizer>): CultiviumBackupEnvelope["fertilizers"][number] {
  return record;
}

function persistNutritionProgramForBackup(
  program: CultiviumBackupEnvelope["nutritionPrograms"][number],
  knownFertilizerIds: ReadonlySet<string>,
): NutritionProgram {
  const sanitizedOrder = sanitizeFertilizerDisplayOrderIdsForCatalog(
    program.fertilizerDisplayOrderIds,
    knownFertilizerIds,
  );
  const { fertilizerDisplayOrderIds: _order, ...programWithoutOrder } = program;
  return sanitizedOrder === undefined
    ? programWithoutOrder
    : { ...programWithoutOrder, fertilizerDisplayOrderIds: [...sanitizedOrder] };
}

async function readFertilizerIds(transaction: IDBTransaction): Promise<Set<string>> {
  const records = await idbRequest(transaction.objectStore(FERTILIZER_STORE).getAll());
  return new Set(records.map((record) => String((record as { id: string }).id)));
}

function toBackupWeek(week: Week): BackupWeekRecord {
  return {
    id: week.id,
    nutritionProgramId: week.programId,
    sortOrder: week.sortOrder,
    label: week.label,
  };
}

export class IndexedDbLocalBackupGateway {
  constructor(
    private readonly db: IDBDatabase,
    private readonly referenceRegistry?: PersistedReferenceRegistry,
  ) {}

  async exportEnvelope(): Promise<CultiviumBackupEnvelope> {
    const transaction = this.db.transaction([...BACKUP_STORES], "readonly");

    try {
      const nutrients = (await idbRequest(transaction.objectStore(NUTRIENT_STORE).getAll())).map((record) =>
        toNutrient(record),
      );
      const fertilizers = (await idbRequest(transaction.objectStore(FERTILIZER_STORE).getAll())).map((record) =>
        toBackupFertilizer(toFertilizer(record)),
      );
      const fertilizerCompositions = (
        await idbRequest(transaction.objectStore(FERTILIZER_COMPOSITION_STORE).getAll())
      ).map((record) => toFertilizerComposition(record));
      const fertilizerPrices = await idbRequest(transaction.objectStore(FERTILIZER_PRICE_STORE).getAll());
      const nutritionProgramsRaw = (await idbRequest(
        transaction.objectStore(NUTRITION_PROGRAM_STORE).getAll(),
      )) as NutritionProgram[];
      const nutritionPrograms = nutritionProgramsRaw.map((program) => {
        if (
          program.fertilizerDisplayOrderIds === undefined ||
          program.fertilizerDisplayOrderIds.length === 0
        ) {
          const { fertilizerDisplayOrderIds: _order, ...rest } = program;
          return rest;
        }
        return program;
      });
      const weeks = (await idbRequest(transaction.objectStore(WEEK_STORE).getAll())).map((record) =>
        toBackupWeek(record as Week),
      );
      const recipes = await idbRequest(transaction.objectStore(RECIPE_STORE).getAll());
      const dosageRecords = (await idbRequest(transaction.objectStore(DOSAGE_STORE).getAll())) as Dosage[];
      const dosageSnapshots = await idbRequest(transaction.objectStore(DOSAGE_SNAPSHOT_STORE).getAll());
      await idbTransactionDone(transaction);

      const weekById = new Map((weeks as BackupWeekRecord[]).map((week) => [week.id, week]));
      const programById = new Map(
        (nutritionPrograms as CultiviumBackupEnvelope["nutritionPrograms"]).map((program) => [program.id, program]),
      );
      const recipeToProgramId = new Map<string, string>();
      for (const recipe of recipes as CultiviumBackupEnvelope["recipes"]) {
        const week = weekById.get(recipe.weekId);
        if (week !== undefined) {
          recipeToProgramId.set(recipe.id, week.nutritionProgramId);
        }
      }

      const dosages: BackupDosageRecord[] = dosageRecords.map((dosage) => {
        const programId = recipeToProgramId.get(dosage.recipeId);
        const program = programId === undefined ? undefined : programById.get(programId);
        if (program === undefined) {
          throw new Error(`Could not resolve nutrition program for dosage ${dosage.id}.`);
        }
        return {
          ...dosage,
          referenceVolume: program.referenceVolume,
          referenceVolumeUnit: program.referenceVolumeUnit,
        };
      });

      const envelope: CultiviumBackupEnvelope = {
        nutrients,
        fertilizers,
        fertilizerCompositions,
        fertilizerPrices,
        nutritionPrograms,
        weeks: weeks as BackupWeekRecord[],
        recipes,
        dosages,
        dosageSnapshots,
      };
      assertPersistedEnvelopeIntegrity(envelope);
      return envelope;
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("export local backup", cause);
    }
  }

  async listLocalIdsByCollection(): Promise<ReturnType<typeof createEmptyLocalBackupIds>> {
    const transaction = this.db.transaction([...BACKUP_STORES], "readonly");
    try {
      const ids = createEmptyLocalBackupIds();
      const mutable = ids as {
        -readonly [K in keyof typeof ids]: Set<string>;
      };
      const nutrientIds = await idbRequest(transaction.objectStore(NUTRIENT_STORE).getAll());
      mutable.nutrients = new Set(nutrientIds.map((record) => String((record as { id: string }).id)));
      const fertilizerIds = await idbRequest(transaction.objectStore(FERTILIZER_STORE).getAll());
      mutable.fertilizers = new Set(fertilizerIds.map((record) => String((record as { id: string }).id)));
      const compositionIds = await idbRequest(transaction.objectStore(FERTILIZER_COMPOSITION_STORE).getAll());
      mutable.fertilizerCompositions = new Set(
        compositionIds.map((record) => String((record as { id: string }).id)),
      );
      const priceIds = await idbRequest(transaction.objectStore(FERTILIZER_PRICE_STORE).getAll());
      mutable.fertilizerPrices = new Set(priceIds.map((record) => String((record as { id: string }).id)));
      const programIds = await idbRequest(transaction.objectStore(NUTRITION_PROGRAM_STORE).getAll());
      mutable.nutritionPrograms = new Set(programIds.map((record) => String((record as { id: string }).id)));
      const weekIds = await idbRequest(transaction.objectStore(WEEK_STORE).getAll());
      mutable.weeks = new Set(weekIds.map((record) => String((record as { id: string }).id)));
      const recipeIds = await idbRequest(transaction.objectStore(RECIPE_STORE).getAll());
      mutable.recipes = new Set(recipeIds.map((record) => String((record as { id: string }).id)));
      const dosageIds = await idbRequest(transaction.objectStore(DOSAGE_STORE).getAll());
      mutable.dosages = new Set(dosageIds.map((record) => String((record as { id: string }).id)));
      const snapshotIds = await idbRequest(transaction.objectStore(DOSAGE_SNAPSHOT_STORE).getAll());
      mutable.dosageSnapshots = new Set(snapshotIds.map((record) => String((record as { id: string }).id)));
      await idbTransactionDone(transaction);
      return ids;
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("read local backup ids", cause);
    }
  }

  async mergeEnvelope(plan: MergeImportPlan): Promise<void> {
    const transaction = this.db.transaction([...BACKUP_STORES], "readwrite");

    try {
      for (const nutrient of plan.nutrients) {
        await idbRequest(transaction.objectStore(NUTRIENT_STORE).put(toPersistedNutrientRecord(nutrient)));
      }

      for (const fertilizer of plan.fertilizers) {
        const record = toPersistedFertilizerRecord(
          toFertilizer({
            ...fertilizer,
            nameKey: normalizeFertilizerNameKey(fertilizer.name),
          }),
        );
        await idbRequest(transaction.objectStore(FERTILIZER_STORE).put(record));
      }

      for (const composition of plan.fertilizerCompositions) {
        await idbRequest(
          transaction
            .objectStore(FERTILIZER_COMPOSITION_STORE)
            .put(toPersistedFertilizerCompositionRecord(composition)),
        );
      }

      for (const price of plan.fertilizerPrices) {
        await idbRequest(transaction.objectStore(FERTILIZER_PRICE_STORE).put(price));
      }

      const knownFertilizerIds = await readFertilizerIds(transaction);
      for (const program of plan.nutritionPrograms) {
        await idbRequest(
          transaction
            .objectStore(NUTRITION_PROGRAM_STORE)
            .put(persistNutritionProgramForBackup(program, knownFertilizerIds)),
        );
      }

      for (const week of plan.weeks) {
        const persistedWeek: Week = {
          id: week.id,
          programId: week.nutritionProgramId,
          sortOrder: week.sortOrder,
          label: week.label,
        };
        await idbRequest(transaction.objectStore(WEEK_STORE).put(persistedWeek));
      }

      for (const recipe of plan.recipes) {
        await idbRequest(transaction.objectStore(RECIPE_STORE).put(recipe));
      }

      for (const snapshot of plan.dosageSnapshots) {
        await idbRequest(transaction.objectStore(DOSAGE_SNAPSHOT_STORE).put(snapshot));
      }

      for (const dosage of plan.dosages) {
        const { referenceVolume: _referenceVolume, referenceVolumeUnit: _referenceVolumeUnit, ...persisted } =
          dosage;
        await idbRequest(transaction.objectStore(DOSAGE_STORE).put(persisted as Dosage));
      }

      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("merge local backup", cause);
    }

    if (this.referenceRegistry !== undefined) {
      await hydrateReferenceRegistryFromDatabase(this.db, this.referenceRegistry);
    }
  }

  async replaceEnvelope(envelope: CultiviumBackupEnvelope): Promise<void> {
    assertPersistedEnvelopeIntegrity(envelope);
    const transaction = this.db.transaction([...BACKUP_STORES], "readwrite");

    try {
      for (const storeName of BACKUP_STORES) {
        await idbRequest(transaction.objectStore(storeName).clear());
      }

      for (const nutrient of envelope.nutrients) {
        await idbRequest(transaction.objectStore(NUTRIENT_STORE).put(toPersistedNutrientRecord(nutrient)));
      }

      for (const fertilizer of envelope.fertilizers) {
        const record = toPersistedFertilizerRecord(
          toFertilizer({
            ...fertilizer,
            nameKey: normalizeFertilizerNameKey(fertilizer.name),
          }),
        );
        await idbRequest(transaction.objectStore(FERTILIZER_STORE).put(record));
      }

      for (const composition of envelope.fertilizerCompositions) {
        await idbRequest(
          transaction
            .objectStore(FERTILIZER_COMPOSITION_STORE)
            .put(toPersistedFertilizerCompositionRecord(composition)),
        );
      }

      for (const price of envelope.fertilizerPrices) {
        await idbRequest(transaction.objectStore(FERTILIZER_PRICE_STORE).put(price));
      }

      const knownFertilizerIds = await readFertilizerIds(transaction);
      for (const program of envelope.nutritionPrograms) {
        await idbRequest(
          transaction
            .objectStore(NUTRITION_PROGRAM_STORE)
            .put(persistNutritionProgramForBackup(program, knownFertilizerIds)),
        );
      }

      for (const week of envelope.weeks) {
        const persistedWeek: Week = {
          id: week.id,
          programId: week.nutritionProgramId,
          sortOrder: week.sortOrder,
          label: week.label,
        };
        await idbRequest(transaction.objectStore(WEEK_STORE).put(persistedWeek));
      }

      for (const recipe of envelope.recipes) {
        await idbRequest(transaction.objectStore(RECIPE_STORE).put(recipe));
      }

      for (const snapshot of envelope.dosageSnapshots) {
        await idbRequest(transaction.objectStore(DOSAGE_SNAPSHOT_STORE).put(snapshot));
      }

      for (const dosage of envelope.dosages) {
        const { referenceVolume: _referenceVolume, referenceVolumeUnit: _referenceVolumeUnit, ...persisted } =
          dosage;
        await idbRequest(transaction.objectStore(DOSAGE_STORE).put(persisted as Dosage));
      }

      await idbTransactionDone(transaction);
    } catch (cause) {
      transaction.abort();
      throw wrapIndexedDbFailure("replace local backup", cause);
    }

    if (this.referenceRegistry !== undefined) {
      await hydrateReferenceRegistryFromDatabase(this.db, this.referenceRegistry);
    }
  }

  serializeEnvelope(envelope: CultiviumBackupEnvelope): string {
    return JSON.stringify(envelope, null, 2);
  }
}