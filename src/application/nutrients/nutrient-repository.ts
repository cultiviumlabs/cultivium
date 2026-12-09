import type { Nutrient } from "../../domain/nutrients/nutrient";

export type NutrientReferenceChecker = {
  isNutrientReferenced(nutrientId: string): boolean;
};

export type NutrientRepository = {
  findById(id: string): Promise<Nutrient | undefined>;
  list(): Promise<readonly Nutrient[]>;
  insert(nutrient: Nutrient): Promise<void>;
  replace(nutrient: Nutrient): Promise<void>;
  remove(id: string): Promise<void>;
  isNameTaken(name: string, excludeId?: string): Promise<boolean>;
  isSymbolTaken(symbol: string, excludeId?: string): Promise<boolean>;
  hasReferences(id: string): Promise<boolean>;
};