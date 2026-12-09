import type { FertilizerPrice } from "../fertilizer-prices/fertilizer-price";
import type { PriceCapturePresent } from "./price-capture";

export function toPriceCaptureFromFertilizerPrice(price: FertilizerPrice): PriceCapturePresent {
  return {
    status: "PRESENT",
    monetaryAmount: price.monetaryAmount,
    currencyCode: price.currencyCode,
    packageContent: price.packageContent,
    packageContentUnit: price.packageContentUnit,
    effectiveDate: price.effectiveDate,
  };
}