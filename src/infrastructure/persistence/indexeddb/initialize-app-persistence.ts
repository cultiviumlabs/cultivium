import type { NutrientDependencies } from "../../../domain/nutrients/nutrient";
import type { NutrientReferenceChecker } from "../../../application/nutrients/nutrient-repository";
import type { FertilizerReferenceChecker } from "../../../application/fertilizers/fertilizer-repository";
import {
  createIndexedDbFertilizerReferenceChecker,
  createIndexedDbNutrientReferenceChecker,
} from "./indexeddb-compose-reference-checkers";
import type { FertilizerRegistrationRepository } from "../../../application/fertilizers/fertilizer-registration-repository";
import { IndexedDbFertilizerCompositionRepository } from "./indexeddb-fertilizer-composition-repository";
import { IndexedDbFertilizerRegistrationRepository } from "./indexeddb-fertilizer-registration-repository";
import { IndexedDbFertilizerRepository } from "./indexeddb-fertilizer-repository";
import { IndexedDbNutrientRepository } from "./indexeddb-nutrient-repository";
import { IndexedDbDosageRepository } from "./indexeddb-dosage-repository";
import { IndexedDbDosageSnapshotRepository } from "./indexeddb-dosage-snapshot-repository";
import { IndexedDbFertilizerPriceRepository } from "./indexeddb-fertilizer-price-repository";
import { IndexedDbNutritionProgramRepository } from "./indexeddb-nutrition-program-repository";
import { IndexedDbRecipeRepository } from "./indexeddb-recipe-repository";
import { IndexedDbWeekRepository } from "./indexeddb-week-repository";
import { CULTIVIUM_DB_NAME } from "./db-schema";
import { purgeLegacyNutritionTableStores } from "./migrations/purge-legacy-nutrition-table-stores";
import {
  applyLegacyNutritionTablesMigration,
  runLegacyNutritionTablesMigrationIfNeeded,
} from "./migrations/run-legacy-nutrition-tables-migration";
import type { LegacyNutritionTablesMigrationStatus } from "./migrations/run-legacy-nutrition-tables-migration";
import {
  hydrateReferenceRegistryFromDatabase,
  openNutrientDatabase,
  type OpenNutrientDatabaseOptions,
} from "./open-database";
import { migrateLegacySeedNutrientNames } from "./migrate-legacy-seed-nutrient-names";
import { migrateFertilizerPackagePhysicsIfNeeded } from "./migrate-fertilizer-package-physics";
import { reopenDatabaseWithoutLegacyStoresIfNeeded } from "./migrations/reopen-without-legacy-stores";
import { ensureNutrientSeed } from "./seed-nutrients";
import { PersistedReferenceRegistry } from "./persisted-reference-registry";

export type AppPersistenceRepositories = {
  readonly db: IDBDatabase;
  readonly referenceRegistry: PersistedReferenceRegistry;
  readonly nutrientRepository: IndexedDbNutrientRepository;
  readonly fertilizerRepository: IndexedDbFertilizerRepository;
  readonly fertilizerCompositionRepository: IndexedDbFertilizerCompositionRepository;
  readonly fertilizerRegistrationRepository: FertilizerRegistrationRepository;
  readonly nutritionProgramRepository: IndexedDbNutritionProgramRepository;
  readonly weekRepository: IndexedDbWeekRepository;
  readonly recipeRepository: IndexedDbRecipeRepository;
  readonly dosageRepository: IndexedDbDosageRepository;
  readonly dosageSnapshotRepository: IndexedDbDosageSnapshotRepository;
  readonly fertilizerPriceRepository: IndexedDbFertilizerPriceRepository;
  readonly legacyMigrationStatus: LegacyNutritionTablesMigrationStatus;
};

export type InitializeAppPersistenceOptions = OpenNutrientDatabaseOptions & {
  readonly lockKey?: string;
  readonly seedDependencies?: Partial<NutrientDependencies>;
  readonly nutrientReferenceChecker?: NutrientReferenceChecker;
  readonly fertilizerReferenceChecker?: FertilizerReferenceChecker;
};

const openByDbName = new Map<string, Promise<AppPersistenceRepositories>>();

function resolveDbName(options: OpenNutrientDatabaseOptions): string {
  return options.dbName ?? CULTIVIUM_DB_NAME;
}

export async function initializeAppPersistence(
  options: InitializeAppPersistenceOptions = {},
): Promise<AppPersistenceRepositories> {
  const dbName = resolveDbName(options);
  let opening = openByDbName.get(dbName);
  if (opening === undefined) {
    const attempt = buildAppPersistence(options);
    opening = attempt.catch((error: unknown) => {
      if (openByDbName.get(dbName) === opening) {
        openByDbName.delete(dbName);
      }
      throw error;
    });
    openByDbName.set(dbName, opening);
  }

  return opening;
}

async function buildAppPersistence(
  options: InitializeAppPersistenceOptions,
): Promise<AppPersistenceRepositories> {
  let db = await openNutrientDatabase(options);
  const dbName = resolveDbName(options);
  const lockKey = options.lockKey ?? dbName;

  await ensureNutrientSeed(db, {
    lockKey,
    seedDependencies: options.seedDependencies,
  });
  await migrateLegacySeedNutrientNames(db, { lockKey });
  await migrateFertilizerPackagePhysicsIfNeeded(db);

  const referenceRegistry = new PersistedReferenceRegistry();
  await hydrateReferenceRegistryFromDatabase(db, referenceRegistry);

  const legacyMigrationStatus = await runLegacyNutritionTablesMigrationIfNeeded(db, {
    referenceRegistry,
  });

  if (
    legacyMigrationStatus.kind !== "blocked" &&
    legacyMigrationStatus.kind !== "awaiting_confirmation"
  ) {
    await purgeLegacyNutritionTableStores(db);
    await hydrateReferenceRegistryFromDatabase(db, referenceRegistry);
    db = await reopenDatabaseWithoutLegacyStoresIfNeeded(db, options);
    await hydrateReferenceRegistryFromDatabase(db, referenceRegistry);
  }

  const nutrientReferenceChecker = createIndexedDbNutrientReferenceChecker(
    referenceRegistry,
    options.nutrientReferenceChecker,
  );
  const fertilizerReferenceChecker = createIndexedDbFertilizerReferenceChecker(
    referenceRegistry,
    options.fertilizerReferenceChecker,
  );
  const fertilizerCompositionRepository = new IndexedDbFertilizerCompositionRepository(db, {
    referenceRegistry,
  });
  const fertilizerRegistrationRepository = new IndexedDbFertilizerRegistrationRepository(db, {
    referenceRegistry,
  });
  const dosageRepository = new IndexedDbDosageRepository(db, { referenceRegistry });

  return {
    db,
    referenceRegistry,
    nutrientRepository: new IndexedDbNutrientRepository(db, {
      referenceChecker: nutrientReferenceChecker,
    }),
    fertilizerRepository: new IndexedDbFertilizerRepository(db, {
      referenceChecker: fertilizerReferenceChecker,
    }),
    fertilizerCompositionRepository,
    fertilizerRegistrationRepository,
    nutritionProgramRepository: new IndexedDbNutritionProgramRepository(db),
    weekRepository: new IndexedDbWeekRepository(db),
    recipeRepository: new IndexedDbRecipeRepository(db),
    dosageRepository,
    dosageSnapshotRepository: new IndexedDbDosageSnapshotRepository(db, { referenceRegistry }),
    fertilizerPriceRepository: new IndexedDbFertilizerPriceRepository(db, {
      referenceRegistry,
    }),
    legacyMigrationStatus,
  };
}

export async function confirmPendingLegacyNutritionTablesMigration(
  options: InitializeAppPersistenceOptions = {},
): Promise<LegacyNutritionTablesMigrationStatus> {
  const dbName = resolveDbName(options);
  resetAppPersistenceSingleton(dbName);

  let db = await openNutrientDatabase(options);
  const lockKey = options.lockKey ?? dbName;

  await ensureNutrientSeed(db, {
    lockKey,
    seedDependencies: options.seedDependencies,
  });
  await migrateLegacySeedNutrientNames(db, { lockKey });

  const referenceRegistry = new PersistedReferenceRegistry();
  await hydrateReferenceRegistryFromDatabase(db, referenceRegistry);

  const legacyMigrationStatus = await applyLegacyNutritionTablesMigration(db, {
    referenceRegistry,
  });

  if (legacyMigrationStatus.kind === "migrated") {
    await purgeLegacyNutritionTableStores(db);
    await hydrateReferenceRegistryFromDatabase(db, referenceRegistry);
    db = await reopenDatabaseWithoutLegacyStoresIfNeeded(db, options);
    db.close();
  }

  return legacyMigrationStatus;
}

/** For tests only: clears the open-database singleton cache. */
export function resetAppPersistenceSingleton(dbName?: string): void {
  if (dbName === undefined) {
    openByDbName.clear();
    return;
  }
  openByDbName.delete(dbName);
}