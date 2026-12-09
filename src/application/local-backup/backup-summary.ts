import type { CultiviumBackupEnvelope } from "./backup-envelope";

export type BackupSummary = {
  readonly nutrients: number;
  readonly fertilizers: number;
  readonly fertilizerCompositions: number;
  readonly fertilizerPrices: number;
  readonly nutritionPrograms: number;
  readonly weeks: number;
  readonly recipes: number;
  readonly dosages: number;
  readonly dosageSnapshots: number;
};

export function summarizeBackupEnvelope(envelope: CultiviumBackupEnvelope): BackupSummary {
  return {
    nutrients: envelope.nutrients.length,
    fertilizers: envelope.fertilizers.length,
    fertilizerCompositions: envelope.fertilizerCompositions.length,
    fertilizerPrices: envelope.fertilizerPrices.length,
    nutritionPrograms: envelope.nutritionPrograms.length,
    weeks: envelope.weeks.length,
    recipes: envelope.recipes.length,
    dosages: envelope.dosages.length,
    dosageSnapshots: envelope.dosageSnapshots.length,
  };
}