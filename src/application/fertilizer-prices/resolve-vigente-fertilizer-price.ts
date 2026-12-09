import { toCivilDateString } from "../../domain/fertilizer-prices/civil-date";
import {
  resolveVigentePriceOnDate,
  type FertilizerPrice,
} from "../../domain/fertilizer-prices/fertilizer-price";
import {
  toFertilizerPriceAvailability,
  type FertilizerPriceAvailability,
} from "../../domain/fertilizer-prices/fertilizer-price-availability";
import { ApplicationError } from "../shared/application-error";
import { FertilizerPriceApplicationErrorCode } from "./fertilizer-price-errors";
import type { FertilizerPriceUseCaseContext } from "./use-case-deps";

export type ResolveVigenteFertilizerPriceInput = {
  fertilizerId: string;
  civilDate?: string;
};

export async function resolveVigenteFertilizerPriceUseCase(
  input: ResolveVigenteFertilizerPriceInput,
  context: Pick<FertilizerPriceUseCaseContext, "priceRepository" | "fertilizerRepository" | "domain">,
): Promise<FertilizerPriceAvailability> {
  const fertilizer = await context.fertilizerRepository.findById(input.fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerPriceApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const civilDate =
    input.civilDate ?? toCivilDateString(context.domain.now?.() ?? new Date());
  const prices = await context.priceRepository.listByFertilizer(input.fertilizerId);
  const vigente = resolveVigentePriceOnDate(prices, input.fertilizerId, civilDate);
  return toFertilizerPriceAvailability(vigente);
}

export async function resolveVigenteFertilizerPriceRecordUseCase(
  input: ResolveVigenteFertilizerPriceInput,
  context: Pick<FertilizerPriceUseCaseContext, "priceRepository" | "fertilizerRepository" | "domain">,
): Promise<FertilizerPrice | undefined> {
  const availability = await resolveVigenteFertilizerPriceUseCase(input, context);
  return availability.status === "PRESENT" ? availability.price : undefined;
}