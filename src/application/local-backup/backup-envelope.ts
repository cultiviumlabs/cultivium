import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import type { Recipe } from "../../domain/nutrition-programs/recipe";

export const BACKUP_COLLECTION_KEYS = [
  "nutrients",
  "fertilizers",
  "fertilizerCompositions",
  "fertilizerPrices",
  "nutritionPrograms",
  "weeks",
  "recipes",
  "dosages",
  "dosageSnapshots",
] as const;

export type BackupCollectionKey = (typeof BACKUP_COLLECTION_KEYS)[number];

export type BackupWeekRecord = {
  readonly id: string;
  readonly nutritionProgramId: string;
  readonly sortOrder: number;
  readonly label: string;
};

export type BackupDosageRecord = Dosage & {
  readonly referenceVolume: number;
  readonly referenceVolumeUnit: "L";
};

export type CultiviumBackupEnvelope = {
  readonly nutrients: readonly Nutrient[];
  readonly fertilizers: readonly Fertilizer[];
  readonly fertilizerCompositions: readonly FertilizerComposition[];
  readonly fertilizerPrices: readonly FertilizerPrice[];
  readonly nutritionPrograms: readonly NutritionProgram[];
  readonly weeks: readonly BackupWeekRecord[];
  readonly recipes: readonly Recipe[];
  readonly dosages: readonly BackupDosageRecord[];
  readonly dosageSnapshots: readonly DosageSnapshot[];
};

export function createEmptyBackupEnvelope(): CultiviumBackupEnvelope {
  return {
    nutrients: [],
    fertilizers: [],
    fertilizerCompositions: [],
    fertilizerPrices: [],
    nutritionPrograms: [],
    weeks: [],
    recipes: [],
    dosages: [],
    dosageSnapshots: [],
  };
}