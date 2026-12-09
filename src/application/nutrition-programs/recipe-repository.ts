import type { Recipe } from "../../domain/nutrition-programs/recipe";

export type RecipeRepository = {
  findById(id: string): Promise<Recipe | undefined>;
  findByWeekId(weekId: string): Promise<Recipe | undefined>;
  insert(recipe: Recipe): Promise<void>;
  update(recipe: Recipe): Promise<void>;
  remove(id: string): Promise<void>;
};