import type { Dosage } from "./dosage";

export function nextDosageSortOrderInRecipe(dosages: readonly Dosage[]): number {
  if (dosages.length === 0) {
    return 1;
  }
  return Math.max(...dosages.map((dosage) => dosage.sortOrder)) + 1;
}