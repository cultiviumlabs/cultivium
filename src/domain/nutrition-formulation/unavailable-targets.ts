import type { FormulationCandidateColumn } from "./types";

export type FormulationTargetClassification = {
  readonly deliveryUnavailableNutrientIds: readonly string[];
  readonly unsuppliedTargetNutrientIds: readonly string[];
  readonly suppliedTargetNutrientIds: readonly string[];
};

function candidateContributesPositiveMg(
  column: FormulationCandidateColumn,
  nutrientId: string,
): boolean {
  if (column.unavailableNutrientIds.has(nutrientId)) {
    return false;
  }
  const mg = column.unitColumnMgByNutrientId.get(nutrientId) ?? 0;
  return mg > 0;
}

function isDeliveryUnavailableTarget(
  nutrientId: string,
  candidates: readonly FormulationCandidateColumn[],
): boolean {
  return (
    candidates.length > 0 &&
    candidates.every((column) => column.unavailableNutrientIds.has(nutrientId))
  );
}

export function classifyFormulationTargets(
  targetNutrientIds: readonly string[],
  candidates: readonly FormulationCandidateColumn[],
): FormulationTargetClassification {
  const deliveryUnavailableNutrientIds: string[] = [];
  const unsuppliedTargetNutrientIds: string[] = [];
  const suppliedTargetNutrientIds: string[] = [];

  for (const nutrientId of targetNutrientIds) {
    if (isDeliveryUnavailableTarget(nutrientId, candidates)) {
      deliveryUnavailableNutrientIds.push(nutrientId);
      continue;
    }
    const hasPositive = candidates.some((column) =>
      candidateContributesPositiveMg(column, nutrientId),
    );
    if (hasPositive) {
      suppliedTargetNutrientIds.push(nutrientId);
    } else {
      unsuppliedTargetNutrientIds.push(nutrientId);
    }
  }

  return {
    deliveryUnavailableNutrientIds,
    unsuppliedTargetNutrientIds,
    suppliedTargetNutrientIds,
  };
}

/** Nutrients blocked on every candidate column by the delivery engine (for example missing package physics). */
export function findDeliveryUnavailableTargetNutrients(
  targetNutrientIds: readonly string[],
  candidates: readonly FormulationCandidateColumn[],
): string[] {
  return [...classifyFormulationTargets(targetNutrientIds, candidates).deliveryUnavailableNutrientIds];
}

/** @deprecated Use findDeliveryUnavailableTargetNutrients for blocking checks. */
export function findUnavailableTargetNutrients(
  targetNutrientIds: readonly string[],
  candidates: readonly FormulationCandidateColumn[],
): string[] {
  return findDeliveryUnavailableTargetNutrients(targetNutrientIds, candidates);
}