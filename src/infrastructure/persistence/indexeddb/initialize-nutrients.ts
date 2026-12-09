import type { NutrientDependencies } from "../../../domain/nutrients/nutrient";
import type { NutrientReferenceChecker } from "../../../application/nutrients/nutrient-repository";
import type { OpenNutrientDatabaseOptions } from "./open-database";
import {
  initializeAppPersistence,
  resetAppPersistenceSingleton,
} from "./initialize-app-persistence";
import type { IndexedDbNutrientRepository } from "./indexeddb-nutrient-repository";

export type InitializeNutrientPersistenceOptions = OpenNutrientDatabaseOptions & {
  readonly lockKey?: string;
  readonly seedDependencies?: Partial<NutrientDependencies>;
  readonly referenceChecker?: NutrientReferenceChecker;
};

export async function initializeNutrientPersistence(
  options: InitializeNutrientPersistenceOptions = {},
): Promise<IndexedDbNutrientRepository> {
  const persistence = await initializeAppPersistence({
    ...options,
    nutrientReferenceChecker: options.referenceChecker,
  });
  return persistence.nutrientRepository;
}

/** Apenas para testes: reinicia o cache de abertura por nome de banco. */
export function resetNutrientPersistenceSingleton(dbName?: string): void {
  resetAppPersistenceSingleton(dbName);
}