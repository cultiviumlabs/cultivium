import type { FertilizerReferenceChecker } from "../../../application/fertilizers/fertilizer-repository";
import type { NutrientReferenceChecker } from "../../../application/nutrients/nutrient-repository";
import type { InMemoryFertilizerCompositionRepository } from "./in-memory-fertilizer-composition-repository";
import type { InMemoryFertilizerPriceRepository } from "./in-memory-p1-repositories";
import type { InMemoryDosageRepository } from "./in-memory-p1-repositories";

export type ExternalFertilizerReferenceChecker = FertilizerReferenceChecker;

export type FertilizerPlanningUsageChecker = {
  hasPlanningUsage(fertilizerId: string): boolean;
};

export type FertilizerSnapshotUsageChecker = {
  hasSnapshotUsage(fertilizerId: string): boolean;
};

export function createFertilizerReferenceChecker(
  compositionRepository: InMemoryFertilizerCompositionRepository,
  planningUsage: FertilizerPlanningUsageChecker,
  priceRepository?: InMemoryFertilizerPriceRepository,
  external: ExternalFertilizerReferenceChecker = { isFertilizerReferenced: () => false },
  snapshotUsage?: FertilizerSnapshotUsageChecker,
): FertilizerReferenceChecker {
  return {
    isFertilizerReferenced: (fertilizerId: string) => {
      if (external.isFertilizerReferenced(fertilizerId)) {
        return true;
      }
      if (compositionRepository.hasCompositionForFertilizer(fertilizerId)) {
        return true;
      }
      if (priceRepository?.hasForFertilizer(fertilizerId)) {
        return true;
      }
      if (snapshotUsage?.hasSnapshotUsage(fertilizerId)) {
        return true;
      }
      return planningUsage.hasPlanningUsage(fertilizerId);
    },
  };
}

export function createDosagePlanningUsageChecker(
  dosageRepository: InMemoryDosageRepository,
): FertilizerPlanningUsageChecker {
  return {
    hasPlanningUsage: (fertilizerId: string) => dosageRepository.hasFertilizerUsage(fertilizerId),
  };
}

export type NutrientSnapshotUsageChecker = {
  hasSnapshotUsage(nutrientId: string): boolean;
};

export function createNutrientReferenceCheckerFromCompositions(
  compositionRepository: InMemoryFertilizerCompositionRepository,
  external: NutrientReferenceChecker = { isNutrientReferenced: () => false },
  snapshotUsage?: NutrientSnapshotUsageChecker,
): NutrientReferenceChecker {
  return {
    isNutrientReferenced: (nutrientId: string) => {
      if (external.isNutrientReferenced(nutrientId)) {
        return true;
      }
      if (compositionRepository.hasCompositionForNutrient(nutrientId)) {
        return true;
      }
      return snapshotUsage?.hasSnapshotUsage(nutrientId) ?? false;
    },
  };
}