import { ApplicationError } from "../shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "./fertilizer-composition-errors";
import type { FertilizerCompositionUseCaseContext } from "./use-case-deps";

export async function removeFertilizerCompositionUseCase(
  id: string,
  context: FertilizerCompositionUseCaseContext,
): Promise<void> {
  const composition = await context.compositionRepository.findById(id);
  if (composition === undefined) {
    throw new ApplicationError(
      FertilizerCompositionApplicationErrorCode.NOT_FOUND,
      "Composition declaration was not found.",
    );
  }

  await context.compositionRepository.remove(id);
}