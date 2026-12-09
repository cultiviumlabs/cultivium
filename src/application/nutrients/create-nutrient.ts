import {
  createNutrient,
  type CreateNutrientInput,
  type Nutrient,
} from "../../domain/nutrients/nutrient";
import type { NutrientUseCaseContext } from "./use-case-deps";

export async function createNutrientUseCase(
  input: CreateNutrientInput,
  context: NutrientUseCaseContext,
): Promise<Nutrient> {
  const existing = await context.repository.list();
  const nutrient = createNutrient(input, existing, context.domain);
  await context.repository.insert(nutrient);
  return nutrient;
}