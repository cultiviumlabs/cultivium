import {
  updateFertilizerComposition,
  type FertilizerComposition,
  type UpdateFertilizerCompositionInput,
} from "../../domain/fertilizer-compositions/fertilizer-composition";
import { ApplicationError } from "../shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "./fertilizer-composition-errors";
import type { FertilizerCompositionUseCaseContext } from "./use-case-deps";

export type UpdateFertilizerCompositionUseCaseInput = Omit<
  UpdateFertilizerCompositionInput,
  "nutrientSymbol"
>;

export async function updateFertilizerCompositionUseCase(
  id: string,
  patch: UpdateFertilizerCompositionUseCaseInput,
  context: FertilizerCompositionUseCaseContext,
): Promise<FertilizerComposition> {
  const current = await context.compositionRepository.findById(id);
  if (current === undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.NOT_FOUND,
      "Composition declaration was not found.",
    );
  }

  const nutrient = await context.nutrientRepository.findById(current.nutrientId);
  if (nutrient === undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND,
      "Nutrient was not found.",
    );
  }

  const updated = updateFertilizerComposition(current, {
    ...patch,
    nutrientSymbol: nutrient.symbol,
  });

  if (updated === current) {
    return current;
  }

  await context.compositionRepository.replace(updated);
  return updated;
}