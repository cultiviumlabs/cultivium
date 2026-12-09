import type { Nutrient } from "../../domain/nutrients/nutrient";
import type { NutrientUseCaseContext } from "./use-case-deps";

export async function listNutrientsUseCase(
  context: NutrientUseCaseContext,
): Promise<readonly Nutrient[]> {
  return context.repository.list();
}