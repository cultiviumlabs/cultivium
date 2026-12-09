import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function removeProgramWeekUseCase(
  programId: string,
  weekId: string,
  context: NutritionProgramDetailContext,
) {
  const week = await context.weekRepository.findById(weekId);
  if (week === undefined || week.programId !== programId) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.WEEK_NOT_FOUND,
      "Week was not found in this program.",
    );
  }

  const recipe = await context.recipeRepository.findByWeekId(weekId);
  if (recipe !== undefined) {
    const dosages = await context.dosageRepository.listByRecipe(recipe.id);
    for (const dosage of dosages) {
      await context.dosageRepository.remove(dosage.id);
    }
    await context.recipeRepository.remove(recipe.id);
  }

  await context.weekRepository.remove(weekId);
}