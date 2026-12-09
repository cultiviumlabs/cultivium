import { compareCivilDates } from "../../domain/fertilizer-prices/civil-date";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { ApplicationError } from "../shared/application-error";
import { FertilizerPriceApplicationErrorCode } from "./fertilizer-price-errors";
import type { FertilizerPriceUseCaseContext } from "./use-case-deps";

function sortPriceHistory(prices: readonly FertilizerPrice[]): readonly FertilizerPrice[] {
  return [...prices].sort((left, right) => {
    const byEffectiveDate = compareCivilDates(right.effectiveDate, left.effectiveDate);
    if (byEffectiveDate !== 0) {
      return byEffectiveDate;
    }
    return right.createdAt.localeCompare(left.createdAt);
  });
}

export async function listFertilizerPricesUseCase(
  fertilizerId: string,
  context: Pick<FertilizerPriceUseCaseContext, "priceRepository" | "fertilizerRepository">,
): Promise<readonly FertilizerPrice[]> {
  const fertilizer = await context.fertilizerRepository.findById(fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerPriceApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const prices = await context.priceRepository.listByFertilizer(fertilizerId);
  return sortPriceHistory(prices);
}