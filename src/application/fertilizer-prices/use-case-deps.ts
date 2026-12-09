import type {
  FertilizerPriceDependencies,
} from "../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerRepository } from "../fertilizers/fertilizer-repository";
import type { FertilizerPriceRepository } from "./fertilizer-price-repository";

export type FertilizerPriceUseCaseContext = {
  priceRepository: FertilizerPriceRepository;
  fertilizerRepository: FertilizerRepository;
  domain: Partial<FertilizerPriceDependencies>;
};