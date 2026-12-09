import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import type { DosageSnapshotRepository } from "../dosage-snapshots/dosage-snapshot-repository";
import type { DosageRepository } from "../dosages/dosage-repository";
import type { NutritionProgramRepository } from "../nutrition-programs/nutrition-program-repository";
import type { RecipeRepository } from "../nutrition-programs/recipe-repository";
import type { WeekRepository } from "../nutrition-programs/week-repository";
import type { DeleteFertilizerUseCaseContext } from "./delete-fertilizer";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerPriceRepository } from "../fertilizer-prices/fertilizer-price-repository";
import type { FertilizerRepository } from "./fertilizer-repository";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export function emptyFertilizerDeletePersistenceDeps() {
  return {
    programRepository: new InMemoryNutritionProgramRepository(),
    weekRepository: new InMemoryWeekRepository(),
    recipeRepository: new InMemoryRecipeRepository(),
    dosageRepository: new InMemoryDosageRepository(),
    snapshotRepository: new InMemoryDosageSnapshotRepository(),
  };
}

export function buildDeleteFertilizerUseCaseContext(
  base: FertilizerUseCaseContext & {
    compositionRepository: FertilizerCompositionRepository;
    priceRepository?: FertilizerPriceRepository;
  },
  overrides: Partial<ReturnType<typeof emptyFertilizerDeletePersistenceDeps>> = {},
): DeleteFertilizerUseCaseContext {
  return {
    ...base,
    ...emptyFertilizerDeletePersistenceDeps(),
    ...overrides,
  };
}

export type FertilizerDeletePersistenceLike = {
  fertilizerRepository: FertilizerRepository;
  fertilizerCompositionRepository: FertilizerCompositionRepository;
  fertilizerPriceRepository: FertilizerPriceRepository;
  nutritionProgramRepository: NutritionProgramRepository;
  weekRepository: WeekRepository;
  recipeRepository: RecipeRepository;
  dosageRepository: DosageRepository;
  dosageSnapshotRepository: DosageSnapshotRepository;
};

export function deleteFertilizerContextFromPersistence(
  persistence: FertilizerDeletePersistenceLike,
  domain: FertilizerUseCaseContext["domain"] = {},
): DeleteFertilizerUseCaseContext {
  return {
    repository: persistence.fertilizerRepository,
    domain,
    compositionRepository: persistence.fertilizerCompositionRepository,
    priceRepository: persistence.fertilizerPriceRepository,
    programRepository: persistence.nutritionProgramRepository,
    weekRepository: persistence.weekRepository,
    recipeRepository: persistence.recipeRepository,
    dosageRepository: persistence.dosageRepository,
    snapshotRepository: persistence.dosageSnapshotRepository,
  };
}