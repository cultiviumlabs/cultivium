import { updateWeekLabel } from "../../domain/nutrition-programs/week";
import { DomainError } from "../../domain/shared/domain-error";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function updateProgramWeekLabelUseCase(
  programId: string,
  weekId: string,
  label: string,
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const week = await context.weekRepository.findById(weekId);
  if (week === undefined || week.programId !== programId) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.WEEK_NOT_FOUND,
      "Week was not found in this program.",
    );
  }

  let updatedWeek;
  try {
    updatedWeek = updateWeekLabel(week, label);
  } catch (cause) {
    const message = cause instanceof DomainError ? cause.message : "Week label is invalid.";
    throw new ApplicationError(NutritionProgramApplicationErrorCode.WEEK_LABEL_INVALID, message);
  }

  if (updatedWeek.label === week.label) {
    return updatedWeek;
  }

  await context.weekRepository.update(updatedWeek);
  return updatedWeek;
}