import {
  BACKUP_COLLECTION_KEYS,
  type BackupCollectionKey,
  type CultiviumBackupEnvelope,
} from "./backup-envelope";

export type LocalBackupIdsByCollection = {
  readonly [K in BackupCollectionKey]: ReadonlySet<string>;
};

export function collectLocalBackupIds(envelope: CultiviumBackupEnvelope): LocalBackupIdsByCollection {
  return {
    nutrients: new Set(envelope.nutrients.map((item) => item.id)),
    fertilizers: new Set(envelope.fertilizers.map((item) => item.id)),
    fertilizerCompositions: new Set(envelope.fertilizerCompositions.map((item) => item.id)),
    fertilizerPrices: new Set(envelope.fertilizerPrices.map((item) => item.id)),
    nutritionPrograms: new Set(envelope.nutritionPrograms.map((item) => item.id)),
    weeks: new Set(envelope.weeks.map((item) => item.id)),
    recipes: new Set(envelope.recipes.map((item) => item.id)),
    dosages: new Set(envelope.dosages.map((item) => item.id)),
    dosageSnapshots: new Set(envelope.dosageSnapshots.map((item) => item.id)),
  };
}

export function createEmptyLocalBackupIds(): LocalBackupIdsByCollection {
  return {
    nutrients: new Set(),
    fertilizers: new Set(),
    fertilizerCompositions: new Set(),
    fertilizerPrices: new Set(),
    nutritionPrograms: new Set(),
    weeks: new Set(),
    recipes: new Set(),
    dosages: new Set(),
    dosageSnapshots: new Set(),
  };
}

export function countIds(localIds: LocalBackupIdsByCollection): number {
  let total = 0;
  for (const key of BACKUP_COLLECTION_KEYS) {
    total += localIds[key].size;
  }
  return total;
}