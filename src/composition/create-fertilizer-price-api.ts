import {
  listFertilizerPricesUseCase,
  registerFertilizerPriceUseCase,
  resolveVigenteFertilizerPriceUseCase,
  type FertilizerPriceUseCaseContext,
  type ResolveVigenteFertilizerPriceInput,
} from "../application/fertilizer-prices";
import type { CreateFertilizerPriceInput, FertilizerPrice } from "../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerPriceAvailability } from "../domain/fertilizer-prices/fertilizer-price-availability";

export type FertilizerPriceAppApi = {
  listByFertilizer(fertilizerId: string): Promise<readonly FertilizerPrice[]>;
  register(input: CreateFertilizerPriceInput): Promise<FertilizerPrice>;
  resolveVigente(input: ResolveVigenteFertilizerPriceInput): Promise<FertilizerPriceAvailability>;
};

export function createFertilizerPriceAppApi(
  context: FertilizerPriceUseCaseContext,
): FertilizerPriceAppApi {
  return {
    listByFertilizer: (fertilizerId) => listFertilizerPricesUseCase(fertilizerId, context),
    register: (input) => registerFertilizerPriceUseCase(input, context),
    resolveVigente: (input) => resolveVigenteFertilizerPriceUseCase(input, context),
  };
}