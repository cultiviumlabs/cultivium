import {
  createFertilizerPrice,
  type CreateFertilizerPriceInput,
  type FertilizerPrice,
} from "../../domain/fertilizer-prices/fertilizer-price";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "../fertilizers/fertilizer-errors";
import { FertilizerPriceApplicationErrorCode } from "./fertilizer-price-errors";
import type { FertilizerPriceUseCaseContext } from "./use-case-deps";

export async function registerFertilizerPriceUseCase(
  input: CreateFertilizerPriceInput,
  context: FertilizerPriceUseCaseContext,
): Promise<FertilizerPrice> {
  const fertilizer = await context.fertilizerRepository.findById(input.fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerPriceApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const price = createFertilizerPrice(input, context.domain);
  try {
    await context.priceRepository.insert(price);
  } catch (error) {
    if (
      error instanceof ApplicationError &&
      error.code === FertilizerApplicationErrorCode.PERSIST_CONFLICT
    ) {
      throw error;
    }
    throw new ApplicationError(
      FertilizerPriceApplicationErrorCode.PERSIST_CONFLICT,
      "Could not save the fertilizer price. Please try again.",
    );
  }
  return price;
}