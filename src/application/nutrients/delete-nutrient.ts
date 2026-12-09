import { ApplicationError } from "../shared/application-error";
import { NutrientApplicationErrorCode } from "./nutrient-errors";
import type { NutrientUseCaseContext } from "./use-case-deps";

export async function deleteNutrientUseCase(
  id: string,
  context: NutrientUseCaseContext,
): Promise<void> {
  const nutrient = await context.repository.findById(id);
  if (nutrient === undefined) {
    throw new ApplicationError(
      NutrientApplicationErrorCode.NOT_FOUND,
      "Nutrient was not found.",
    );
  }

  if (await context.repository.hasReferences(id)) {
    throw new ApplicationError(
      NutrientApplicationErrorCode.IN_USE,
      "This nutrient is in use and cannot be deleted.",
    );
  }

  await context.repository.remove(id);
}