import type { Nutrient } from "../../domain/nutrients/nutrient";
import { ApplicationError } from "../shared/application-error";
import { NutrientApplicationErrorCode } from "./nutrient-errors";
import type { NutrientUseCaseContext } from "./use-case-deps";

export async function getNutrientUseCase(
  id: string,
  context: NutrientUseCaseContext,
): Promise<Nutrient> {
  const nutrient = await context.repository.findById(id);
  if (nutrient === undefined) {
    throw new ApplicationError(
      NutrientApplicationErrorCode.NOT_FOUND,
      "Nutrient was not found.",
    );
  }
  return nutrient;
}