import type { FormulationCandidateColumn, FormulationDose, FormulationProblem } from "./types";

export function computeIdentityDoses(
  problem: FormulationProblem,
  candidates: readonly FormulationCandidateColumn[],
  zeroDoseThreshold: number,
): FormulationDose[] {
  const scale = problem.wizardVolumeLiters / problem.referenceVolumeLiters;
  const doses: FormulationDose[] = [];
  for (const column of candidates) {
    const referenceQuantity = problem.referenceDoseByFertilizerId.get(column.fertilizerId);
    if (referenceQuantity === undefined || referenceQuantity <= 0) {
      continue;
    }
    const quantity = referenceQuantity * scale;
    if (quantity <= zeroDoseThreshold) {
      continue;
    }
    doses.push({
      fertilizerId: column.fertilizerId,
      quantity,
      quantityUnit: column.quantityUnit,
    });
  }
  return doses;
}