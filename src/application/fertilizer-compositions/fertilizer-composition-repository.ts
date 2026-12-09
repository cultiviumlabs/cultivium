import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";

export type NutrientCompositionReferenceChecker = {
  isNutrientReferencedByComposition(nutrientId: string): boolean;
};

export type FertilizerCompositionRepository = {
  findById(id: string): Promise<FertilizerComposition | undefined>;
  findByFertilizerId(fertilizerId: string): Promise<readonly FertilizerComposition[]>;
  findByFertilizerAndNutrient(
    fertilizerId: string,
    nutrientId: string,
  ): Promise<FertilizerComposition | undefined>;
  insert(composition: FertilizerComposition): Promise<void>;
  replace(composition: FertilizerComposition): Promise<void>;
  remove(id: string): Promise<void>;
};