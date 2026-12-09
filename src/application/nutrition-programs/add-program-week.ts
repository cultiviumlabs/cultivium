import { createRecipe } from "../../domain/nutrition-programs/recipe";
import {
  assertUniqueSortOrderInProgram,
  createWeek,
  type CreateWeekInput,
} from "../../domain/nutrition-programs/week";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramUseCaseContext } from "./use-case-deps";

export type AddProgramWeekInput = CreateWeekInput;

export async function addProgramWeekUseCase(
  input: AddProgramWeekInput,
  context: NutritionProgramUseCaseContext,
) {
  const program = await context.programRepository.findById(input.programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const existingWeeks = await context.weekRepository.listByProgram(input.programId);
  assertUniqueSortOrderInProgram(input.programId, input.sortOrder, existingWeeks);

  const week = createWeek(input, context.domain);
  const recipe = createRecipe({ weekId: week.id }, context.domain);

  await context.weekRepository.insert(week);
  await context.recipeRepository.insert(recipe);

  return { week, recipe };
}