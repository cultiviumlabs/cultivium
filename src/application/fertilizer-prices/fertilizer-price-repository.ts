import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";

export type FertilizerPriceRepository = {
  findById(id: string): Promise<FertilizerPrice | undefined>;
  listByFertilizer(fertilizerId: string): Promise<readonly FertilizerPrice[]>;
  list(): Promise<readonly FertilizerPrice[]>;
  insert(price: FertilizerPrice): Promise<void>;
  remove(id: string): Promise<void>;
};