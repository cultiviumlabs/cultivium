import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";

export type NutritionProgramRepository = {
  findById(id: string): Promise<NutritionProgram | undefined>;
  list(): Promise<readonly NutritionProgram[]>;
  insert(program: NutritionProgram): Promise<void>;
  replace(program: NutritionProgram): Promise<void>;
  remove(id: string): Promise<void>;
};