import type { Fertilizer } from "./fertilizer";
import type { QuantityUnit } from "../dosage-units/quantity-unit";

export function resolveFertilizerPlanningQuantityUnit(fertilizer: Fertilizer): QuantityUnit {
  return fertilizer.physicalState === "LIQUID" ? "ML" : "G";
}