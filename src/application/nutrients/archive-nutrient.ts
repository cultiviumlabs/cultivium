import type { Nutrient } from "../../domain/nutrients/nutrient";
import type { NutrientUseCaseContext } from "./use-case-deps";
import { updateNutrientUseCase } from "./update-nutrient";

export async function archiveNutrientUseCase(
  id: string,
  context: NutrientUseCaseContext,
): Promise<Nutrient> {
  return updateNutrientUseCase(id, { isArchived: true }, context);
}