import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { removeProgramWeekUseCase } from "./remove-program-week";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function deleteNutritionProgramUseCase(
  programId: string,
  context: NutritionProgramDetailContext,
): Promise<void> {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const weeks = await context.weekRepository.listByProgram(programId);
  for (const week of weeks) {
    await removeProgramWeekUseCase(programId, week.id, context);
  }

  await context.programRepository.remove(programId);
}