import type { FertilizerReferenceChecker } from "../../../application/fertilizers/fertilizer-repository";
import type { NutrientReferenceChecker } from "../../../application/nutrients/nutrient-repository";
import type { PersistedReferenceRegistry } from "./persisted-reference-registry";

const noopNutrientChecker: NutrientReferenceChecker = {
  isNutrientReferenced: () => false,
};

const noopFertilizerChecker: FertilizerReferenceChecker = {
  isFertilizerReferenced: () => false,
};

export function createIndexedDbNutrientReferenceChecker(
  registry: PersistedReferenceRegistry,
  external: NutrientReferenceChecker = noopNutrientChecker,
): NutrientReferenceChecker {
  return {
    isNutrientReferenced: (nutrientId: string) => {
      if (external.isNutrientReferenced(nutrientId)) {
        return true;
      }
      return registry.isNutrientReferenced(nutrientId);
    },
  };
}

export function createIndexedDbFertilizerReferenceChecker(
  registry: PersistedReferenceRegistry,
  external: FertilizerReferenceChecker = noopFertilizerChecker,
): FertilizerReferenceChecker {
  return {
    isFertilizerReferenced: (fertilizerId: string) => {
      if (external.isFertilizerReferenced(fertilizerId)) {
        return true;
      }
      return registry.isFertilizerReferenced(fertilizerId);
    },
  };
}