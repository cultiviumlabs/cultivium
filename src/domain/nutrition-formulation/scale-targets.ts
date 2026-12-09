import type { RecipeNutrientDelivery } from "../recipe-nutrient-delivery/nutrient-delivery-types";

export function scaleNutrientTargetsToWizardVolume(
  deliveries: readonly RecipeNutrientDelivery[],
  referenceVolumeLiters: number,
  wizardVolumeLiters: number,
): Map<string, number> {
  if (referenceVolumeLiters <= 0 || wizardVolumeLiters <= 0) {
    return new Map();
  }
  const factor = wizardVolumeLiters / referenceVolumeLiters;
  const scaled = new Map<string, number>();
  for (const entry of deliveries) {
    scaled.set(entry.nutrientId, entry.amountMg * factor);
  }
  return scaled;
}