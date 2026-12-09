import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { recomputeAndPersistRecipeNutrientDeliveries } from "./recompute-recipe-nutrient-deliveries";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function removeFertilizerFromProgramUseCase(
  programId: string,
  fertilizerId: string,
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const weeks = await context.weekRepository.listByProgram(programId);
  let removedCount = 0;

  const recipesToRefresh: Awaited<ReturnType<typeof context.recipeRepository.findByWeekId>>[] = [];

  for (const week of weeks) {
    const recipe = await context.recipeRepository.findByWeekId(week.id);
    if (recipe === undefined) {
      continue;
    }
    const dosages = await context.dosageRepository.listByRecipe(recipe.id);
    for (const dosage of dosages) {
      if (dosage.fertilizerId === fertilizerId) {
        await context.dosageRepository.remove(dosage.id);
        removedCount += 1;
        recipesToRefresh.push(recipe);
      }
    }
  }

  if (removedCount === 0) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_NOT_IN_PROGRAM,
      "This fertilizer is not part of the program.",
    );
  }

  const seenRecipeIds = new Set<string>();
  for (const recipe of recipesToRefresh) {
    if (recipe === undefined || seenRecipeIds.has(recipe.id)) {
      continue;
    }
    seenRecipeIds.add(recipe.id);
    await recomputeAndPersistRecipeNutrientDeliveries(recipe, program.referenceVolume, context);
  }

  return { removedCount };
}