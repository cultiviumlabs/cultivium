import {
  updateNutrient,
  type Nutrient,
  type UpdateNutrientInput,
} from "../../domain/nutrients/nutrient";
import { ApplicationError } from "../shared/application-error";
import { NutrientApplicationErrorCode } from "./nutrient-errors";
import type { NutrientUseCaseContext } from "./use-case-deps";

export async function updateNutrientUseCase(
  id: string,
  patch: UpdateNutrientInput,
  context: NutrientUseCaseContext,
): Promise<Nutrient> {
  const current = await context.repository.findById(id);
  if (current === undefined) {
    throw new ApplicationError(
      NutrientApplicationErrorCode.NOT_FOUND,
      "Nutrient was not found.",
    );
  }

  const existing = await context.repository.list();
  const updated = updateNutrient(current, patch, existing, context.domain);

  if (updated === current) {
    return current;
  }

  await context.repository.replace(updated);
  return updated;
}