import { updateNutritionProgramFertilizerDisplayOrder } from "../../domain/nutrition-programs/nutrition-program";
import { DomainError } from "../../domain/shared/domain-error";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function updateFertilizerDisplayOrderUseCase(
  programId: string,
  fertilizerDisplayOrderIds: readonly string[],
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  let updatedProgram;
  try {
    updatedProgram = updateNutritionProgramFertilizerDisplayOrder(
      program,
      fertilizerDisplayOrderIds,
      context.domain,
    );
  } catch (cause) {
    const message =
      cause instanceof DomainError ? cause.message : "Fertilizer display order is invalid.";
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_DISPLAY_ORDER_INVALID,
      message,
    );
  }

  if (
    updatedProgram.updatedAt === program.updatedAt &&
    updatedProgram.fertilizerDisplayOrderIds === program.fertilizerDisplayOrderIds
  ) {
    return updatedProgram;
  }

  await context.programRepository.replace(updatedProgram);
  return updatedProgram;
}