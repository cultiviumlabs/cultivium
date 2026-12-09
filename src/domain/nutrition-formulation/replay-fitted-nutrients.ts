import type { FormulationCandidateColumn, FormulationDose } from "./types";

export function replayFittedNutrients(
  candidates: readonly FormulationCandidateColumn[],
  doses: readonly FormulationDose[],
): Map<string, number> {
  const doseByFertilizer = new Map(doses.map((dose) => [dose.fertilizerId, dose.quantity]));
  const fitted = new Map<string, number>();
  for (const column of candidates) {
    const quantity = doseByFertilizer.get(column.fertilizerId);
    if (quantity === undefined || quantity === 0) {
      continue;
    }
    for (const [nutrientId, unitMg] of column.unitColumnMgByNutrientId) {
      fitted.set(nutrientId, (fitted.get(nutrientId) ?? 0) + unitMg * quantity);
    }
  }
  return fitted;
}