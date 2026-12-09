import type { NutritionProgramUseCaseContext } from "./use-case-deps";

export async function listNutritionProgramsUseCase(context: NutritionProgramUseCaseContext) {
  const programs = await context.programRepository.list();
  return [...programs].sort((left, right) => left.name.localeCompare(right.name));
}