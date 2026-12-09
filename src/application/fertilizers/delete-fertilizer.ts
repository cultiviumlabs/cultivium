import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerPriceRepository } from "../fertilizer-prices/fertilizer-price-repository";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export type DeleteFertilizerUseCaseContext = FertilizerUseCaseContext & {
  readonly compositionRepository: FertilizerCompositionRepository;
  readonly priceRepository?: FertilizerPriceRepository;
};

export async function deleteFertilizerUseCase(
  id: string,
  context: DeleteFertilizerUseCaseContext,
): Promise<void> {
  const fertilizer = await context.repository.findById(id);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  if (await context.repository.hasReferences(id)) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.IN_USE,
      "This fertilizer is in use and cannot be deleted.",
    );
  }

  await context.repository.remove(id);
}