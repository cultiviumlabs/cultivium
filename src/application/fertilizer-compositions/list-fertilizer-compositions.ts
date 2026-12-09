import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "../fertilizers/fertilizer-errors";
import type { FertilizerCompositionUseCaseContext } from "./use-case-deps";

export async function listFertilizerCompositionsUseCase(
  fertilizerId: string,
  context: FertilizerCompositionUseCaseContext,
): Promise<readonly FertilizerComposition[]> {
  const fertilizer = await context.fertilizerRepository.findById(fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }
  return context.compositionRepository.findByFertilizerId(fertilizerId);
}