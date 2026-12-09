import type { FertilizerPrice } from "./fertilizer-price";

export type FertilizerPriceAvailability =
  | { readonly status: "ABSENT" }
  | { readonly status: "PRESENT"; readonly price: FertilizerPrice };

export function toFertilizerPriceAvailability(
  price: FertilizerPrice | undefined,
): FertilizerPriceAvailability {
  if (price === undefined) {
    return { status: "ABSENT" };
  }
  return { status: "PRESENT", price };
}