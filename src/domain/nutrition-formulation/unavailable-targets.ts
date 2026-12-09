import type { FormulationCandidateColumn } from "./types";

export function findUnavailableTargetNutrients(
  targetNutrientIds: readonly string[],
  candidates: readonly FormulationCandidateColumn[],
): string[] {
  const unavailable: string[] = [];
  for (const nutrientId of targetNutrientIds) {
    let canContribute = false;
    for (const column of candidates) {
      if (column.unavailableNutrientIds.has(nutrientId)) {
        continue;
      }
      const mg = column.unitColumnMgByNutrientId.get(nutrientId) ?? 0;
      if (mg > 0) {
        canContribute = true;
        break;
      }
    }
    if (!canContribute) {
      unavailable.push(nutrientId);
    }
  }
  return unavailable;
}