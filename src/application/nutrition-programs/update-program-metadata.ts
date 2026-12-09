import {
  updateNutritionProgram,
  type UpdateNutritionProgramInput,
} from "../../domain/nutrition-programs/nutrition-program";
import { DomainError } from "../../domain/shared/domain-error";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export type UpdateProgramMetadataInput = {
  readonly name: string;
  readonly description: string | null;
};

export async function updateProgramMetadataUseCase(
  programId: string,
  input: UpdateProgramMetadataInput,
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const patch: UpdateNutritionProgramInput = {
    name: input.name,
    description: input.description,
  };

  let updatedProgram;
  try {
    updatedProgram = updateNutritionProgram(program, patch, context.domain);
  } catch (cause) {
    const message =
      cause instanceof DomainError ? cause.message : "Nutrition program metadata is invalid.";
    throw new ApplicationError(NutritionProgramApplicationErrorCode.METADATA_INVALID, message);
  }

  if (
    updatedProgram.name === program.name &&
    updatedProgram.description === program.description &&
    updatedProgram.updatedAt === program.updatedAt
  ) {
    return updatedProgram;
  }

  await context.programRepository.replace(updatedProgram);
  return updatedProgram;
}