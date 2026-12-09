import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { ApplicationError } from "../shared/application-error";
import type { NutritionProgramRepository } from "../nutrition-programs/nutrition-program-repository";
import type { RecipeRepository } from "../nutrition-programs/recipe-repository";
import type { WeekRepository } from "../nutrition-programs/week-repository";
import { NutritionProgramApplicationErrorCode } from "../nutrition-programs/nutrition-program-errors";
import { DosageApplicationErrorCode } from "./dosage-errors";

export type ProgramRecipeContext = {
  recipeRepository: RecipeRepository;
  weekRepository: WeekRepository;
  programRepository: NutritionProgramRepository;
};

export async function resolveProgramForRecipe(
  recipeId: string,
  context: ProgramRecipeContext,
): Promise<NutritionProgram> {
  const recipe = await context.recipeRepository.findById(recipeId);
  if (recipe === undefined) {
    throw new ApplicationError(
      DosageApplicationErrorCode.RECIPE_NOT_FOUND,
      "Recipe was not found.",
    );
  }

  const week = await context.weekRepository.findById(recipe.weekId);
  if (week === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.WEEK_NOT_FOUND,
      "Week was not found for this recipe.",
    );
  }

  const program = await context.programRepository.findById(week.programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  return program;
}