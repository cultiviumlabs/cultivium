import type { NutrientDependencies } from "../../domain/nutrients/nutrient";
import type { NutrientRepository } from "./nutrient-repository";

export type NutrientUseCaseContext = {
  repository: NutrientRepository;
  domain: Partial<NutrientDependencies>;
};