import type { BackupCollectionKey } from "./backup-envelope";
import { BACKUP_COLLECTION_KEYS, type CultiviumBackupEnvelope } from "./backup-envelope";
import type { LocalBackupIdsByCollection } from "./local-backup-ids";

export type MergeImportCollectionSummary = {
  readonly toAdd: number;
  readonly skipped: number;
};

export type MergeImportSummary = {
  readonly nutrients: MergeImportCollectionSummary;
  readonly fertilizers: MergeImportCollectionSummary;
  readonly fertilizerCompositions: MergeImportCollectionSummary;
  readonly fertilizerPrices: MergeImportCollectionSummary;
  readonly nutritionPrograms: MergeImportCollectionSummary;
  readonly weeks: MergeImportCollectionSummary;
  readonly recipes: MergeImportCollectionSummary;
  readonly dosages: MergeImportCollectionSummary;
  readonly dosageSnapshots: MergeImportCollectionSummary;
  readonly totalToAdd: number;
};

function summarizeCollection(
  incomingCount: number,
  localIds: ReadonlySet<string>,
  incoming: ReadonlyArray<{ readonly id: string }>,
): MergeImportCollectionSummary {
  let skipped = 0;
  for (const item of incoming) {
    if (localIds.has(item.id)) {
      skipped += 1;
    }
  }
  return {
    toAdd: incomingCount - skipped,
    skipped,
  };
}

export function summarizeMergeImport(
  incoming: CultiviumBackupEnvelope,
  localIds: LocalBackupIdsByCollection,
): MergeImportSummary {
  const perCollection = {} as Record<BackupCollectionKey, MergeImportCollectionSummary>;
  let totalToAdd = 0;
  for (const key of BACKUP_COLLECTION_KEYS) {
    const summary = summarizeCollection(incoming[key].length, localIds[key], incoming[key]);
    perCollection[key] = summary;
    totalToAdd += summary.toAdd;
  }
  return {
    nutrients: perCollection.nutrients,
    fertilizers: perCollection.fertilizers,
    fertilizerCompositions: perCollection.fertilizerCompositions,
    fertilizerPrices: perCollection.fertilizerPrices,
    nutritionPrograms: perCollection.nutritionPrograms,
    weeks: perCollection.weeks,
    recipes: perCollection.recipes,
    dosages: perCollection.dosages,
    dosageSnapshots: perCollection.dosageSnapshots,
    totalToAdd,
  };
}