import type { Dosage } from "../../domain/nutrition-programs/dosage";

export type DosageRepository = {
  findById(id: string): Promise<Dosage | undefined>;
  listByRecipe(recipeId: string): Promise<readonly Dosage[]>;
  listByFertilizer(fertilizerId: string): Promise<readonly Dosage[]>;
  insert(dosage: Dosage): Promise<void>;
  replace(dosage: Dosage): Promise<void>;
  remove(id: string): Promise<void>;
};