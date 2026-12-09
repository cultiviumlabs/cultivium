import type { FertilizerCompositionAppApi } from "./create-fertilizer-composition-api";
import type { FertilizerAppApi } from "./create-fertilizer-api";
import type { NutrientAppApi } from "./create-nutrient-api";
import type { DosageAppApi } from "./create-dosage-api";
import type { NutritionProgramAppApi } from "./create-nutrition-program-api";
import type { FertilizerPriceAppApi } from "./create-fertilizer-price-api";
import type { LocalBackupAppApi } from "./create-local-backup-api";
import type { LegacyNutritionTablesMigrationStatus } from "../infrastructure/persistence/indexeddb/migrations/run-legacy-nutrition-tables-migration";
import type { LegacyMigrationAppApi } from "./create-legacy-migration-api";
import type { NutritionFormulationAppApi } from "./create-nutrition-formulation-api";

export type AppStartupInfo = {
  readonly legacyMigration: LegacyNutritionTablesMigrationStatus;
};

export type AppServices = {
  readonly nutrients: NutrientAppApi;
  readonly fertilizers: FertilizerAppApi;
  readonly fertilizerCompositions: FertilizerCompositionAppApi;
  readonly dosages: DosageAppApi;
  readonly nutritionPrograms: NutritionProgramAppApi;
  readonly nutritionFormulation: NutritionFormulationAppApi;
  readonly fertilizerPrices: FertilizerPriceAppApi;
  readonly localBackup: LocalBackupAppApi;
  readonly legacyMigration: LegacyMigrationAppApi;
  readonly startup: AppStartupInfo;
};