import {
  confirmPendingLegacyNutritionTablesMigration,
  type InitializeAppPersistenceOptions,
} from "../infrastructure/persistence/indexeddb/initialize-app-persistence";
import type { LegacyNutritionTablesMigrationStatus } from "../infrastructure/persistence/indexeddb/migrations/run-legacy-nutrition-tables-migration";

export type LegacyMigrationAppApi = {
  readonly confirmPending: () => Promise<LegacyNutritionTablesMigrationStatus>;
};

export function createLegacyMigrationAppApi(
  options: InitializeAppPersistenceOptions = {},
): LegacyMigrationAppApi {
  return {
    confirmPending: () => confirmPendingLegacyNutritionTablesMigration(options),
  };
}