import {
  createFertilizerComposition,
  type CreateFertilizerCompositionInput,
  type FertilizerComposition,
} from "../../domain/fertilizer-compositions/fertilizer-composition";
import { ApplicationError } from "../shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "./fertilizer-composition-errors";
import type { FertilizerCompositionUseCaseContext } from "./use-case-deps";

export type AddFertilizerCompositionInput = Omit<
  CreateFertilizerCompositionInput,
  "nutrientSymbol"
>;

export async function addFertilizerCompositionUseCase(
  input: AddFertilizerCompositionInput,
  context: FertilizerCompositionUseCaseContext,
): Promise<FertilizerComposition> {
  const fertilizer = await context.fertilizerRepository.findById(input.fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const nutrient = await context.nutrientRepository.findById(input.nutrientId);
  if (nutrient === undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND,
      "Nutrient was not found.",
    );
  }

  if (nutrient.isArchived) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
      "Archived nutrients cannot be used in new composition declarations.",
    );
  }

  const existing = await context.compositionRepository.findByFertilizerAndNutrient(
    input.fertilizerId,
    input.nutrientId,
  );
  if (existing !== undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
      "This fertilizer already has a composition declaration for this nutrient.",
    );
  }

  const composition = createFertilizerComposition(
    { ...input, nutrientSymbol: nutrient.symbol },
    context.domain,
  );

  await context.compositionRepository.insert(composition);
  return composition;
}