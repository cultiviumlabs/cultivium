import {
  createNutritionProgram,
  type CreateNutritionProgramInput,
} from "../../domain/nutrition-programs/nutrition-program";
import {
  DEFAULT_PROGRAM_WEEK_COUNT,
  defaultWeekLabel,
} from "../../domain/nutrition-programs/program-defaults";
import type { NutritionProgramUseCaseContext } from "./use-case-deps";
import { addProgramWeekUseCase } from "./add-program-week";

export async function createNutritionProgramUseCase(
  input: CreateNutritionProgramInput,
  context: NutritionProgramUseCaseContext,
) {
  const program = createNutritionProgram(input, context.domain);
  await context.programRepository.insert(program);

  for (let sortOrder = 1; sortOrder <= DEFAULT_PROGRAM_WEEK_COUNT; sortOrder += 1) {
    await addProgramWeekUseCase(
      {
        programId: program.id,
        label: defaultWeekLabel(sortOrder),
        sortOrder,
      },
      context,
    );
  }

  return program;
}