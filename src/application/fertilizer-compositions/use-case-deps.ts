import type { FertilizerCompositionDependencies } from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerRepository } from "../fertilizers/fertilizer-repository";
import type { NutrientRepository } from "../nutrients/nutrient-repository";
import type { FertilizerCompositionRepository } from "./fertilizer-composition-repository";

export type FertilizerCompositionUseCaseContext = {
  compositionRepository: FertilizerCompositionRepository;
  fertilizerRepository: FertilizerRepository;
  nutrientRepository: NutrientRepository;
  domain: Partial<FertilizerCompositionDependencies>;
};