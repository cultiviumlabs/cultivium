import { resolveFertilizerCompositionDependencies } from "../domain/fertilizer-compositions/fertilizer-composition";
import { resolveFertilizerDependencies } from "../domain/fertilizers/fertilizer";
import { resolveNutrientDependencies } from "../domain/nutrients/nutrient";
import type {
  AppPersistenceRepositories,
  InitializeAppPersistenceOptions,
} from "../infrastructure/persistence/indexeddb/initialize-app-persistence";
import { createLegacyMigrationAppApi } from "./create-legacy-migration-api";
import type { AppServices } from "./app-services";
import { createFertilizerCompositionAppApi } from "./create-fertilizer-composition-api";
import { createFertilizerAppApi } from "./create-fertilizer-api";
import { createNutrientAppApi } from "./create-nutrient-api";
import { resolveDosageSnapshotDependencies } from "../domain/dosage-snapshots/dosage-snapshot";
import { createDosageAppApi } from "./create-dosage-api";
import { resolveNutritionProgramDependencies } from "../domain/nutrition-programs/nutrition-program";
import { createNutritionProgramAppApi } from "./create-nutrition-program-api";
import { resolveFertilizerPriceDependencies } from "../domain/fertilizer-prices/fertilizer-price";
import { createFertilizerPriceAppApi } from "./create-fertilizer-price-api";
import { createLocalBackupAppApi } from "./create-local-backup-api";
import { IndexedDbLocalBackupGateway } from "../infrastructure/persistence/indexeddb/indexeddb-local-backup-gateway";
import { createNutritionFormulationAppApi } from "./create-nutrition-formulation-api";

export function createAppServices(
  persistence: AppPersistenceRepositories,
  persistenceOptions: InitializeAppPersistenceOptions = {},
): AppServices {
  const nutrientContext = {
    repository: persistence.nutrientRepository,
    domain: resolveNutrientDependencies(),
  };

  const fertilizerContext = {
    repository: persistence.fertilizerRepository,
    compositionRepository: persistence.fertilizerCompositionRepository,
    nutrientRepository: persistence.nutrientRepository,
    registration: persistence.fertilizerRegistrationRepository,
    priceRepository: persistence.fertilizerPriceRepository,
    programRepository: persistence.nutritionProgramRepository,
    weekRepository: persistence.weekRepository,
    recipeRepository: persistence.recipeRepository,
    dosageRepository: persistence.dosageRepository,
    snapshotRepository: persistence.dosageSnapshotRepository,
    domain: resolveFertilizerDependencies(),
    compositionDomain: resolveFertilizerCompositionDependencies(),
  };

  const compositionContext = {
    compositionRepository: persistence.fertilizerCompositionRepository,
    fertilizerRepository: persistence.fertilizerRepository,
    nutrientRepository: persistence.nutrientRepository,
    domain: resolveFertilizerCompositionDependencies(),
  };

  const programDomain = resolveNutritionProgramDependencies();
  const snapshotDomain = resolveDosageSnapshotDependencies();

  const nutritionProgramContext = {
    programRepository: persistence.nutritionProgramRepository,
    weekRepository: persistence.weekRepository,
    recipeRepository: persistence.recipeRepository,
    dosageRepository: persistence.dosageRepository,
    snapshotRepository: persistence.dosageSnapshotRepository,
    fertilizerRepository: persistence.fertilizerRepository,
    compositionRepository: persistence.fertilizerCompositionRepository,
    priceRepository: persistence.fertilizerPriceRepository,
    snapshotDomain,
    domain: programDomain,
  };

  const fertilizerPriceContext = {
    priceRepository: persistence.fertilizerPriceRepository,
    fertilizerRepository: persistence.fertilizerRepository,
    domain: resolveFertilizerPriceDependencies(),
  };

  const dosageContext = {
    dosageRepository: persistence.dosageRepository,
    snapshotRepository: persistence.dosageSnapshotRepository,
    recipeRepository: persistence.recipeRepository,
    weekRepository: persistence.weekRepository,
    programRepository: persistence.nutritionProgramRepository,
    fertilizerRepository: persistence.fertilizerRepository,
    compositionRepository: persistence.fertilizerCompositionRepository,
    priceRepository: persistence.fertilizerPriceRepository,
    snapshotDomain,
  };

  const localBackupGateway = new IndexedDbLocalBackupGateway(
    persistence.db,
    persistence.referenceRegistry,
  );

  return {
    nutrients: createNutrientAppApi(nutrientContext),
    fertilizers: createFertilizerAppApi(fertilizerContext),
    fertilizerCompositions: createFertilizerCompositionAppApi(compositionContext),
    dosages: createDosageAppApi(dosageContext),
    nutritionPrograms: createNutritionProgramAppApi(nutritionProgramContext),
    nutritionFormulation: createNutritionFormulationAppApi(nutritionProgramContext),
    fertilizerPrices: createFertilizerPriceAppApi(fertilizerPriceContext),
    localBackup: createLocalBackupAppApi(localBackupGateway),
    legacyMigration: createLegacyMigrationAppApi(persistenceOptions),
    startup: {
      legacyMigration: persistence.legacyMigrationStatus,
    },
  };
}