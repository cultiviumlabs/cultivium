import {
  applyZeroDoseThreshold,
  getFormulationAlgorithm,
  NNLS_ZERO_DOSE_THRESHOLD_PARAM,
  resolveAlgorithmParameters,
} from "./algorithm-registry";
import { detectFormulationPath } from "./path-detection";
import { computeIdentityDoses } from "./identity-scaling";
import { findUnavailableTargetNutrients } from "./unavailable-targets";
import {
  buildDenseMatrixFromColumns,
  nnlsLawsonHanson,
  residualSumOfSquaresFromSolution,
} from "./nnls-lawson-hanson";
import { replayFittedNutrients } from "./replay-fitted-nutrients";
import type { FormulationCandidateColumn, FormulationDose, FormulationProblem, FormulationResult } from "./types";

function orderCandidates(
  problem: FormulationProblem,
): FormulationCandidateColumn[] {
  const byId = new Map(problem.candidates.map((c) => [c.fertilizerId, c]));
  return problem.candidateFertilizerIds
    .map((id) => byId.get(id))
    .filter((c): c is FormulationCandidateColumn => c !== undefined);
}

function dosesFromVector(
  candidates: readonly FormulationCandidateColumn[],
  quantities: readonly number[],
  zeroDoseThreshold: number,
): FormulationDose[] {
  const doses: FormulationDose[] = [];
  for (let index = 0; index < candidates.length; index += 1) {
    const column = candidates[index]!;
    const raw = quantities[index] ?? 0;
    const quantity = applyZeroDoseThreshold(raw, zeroDoseThreshold);
    if (quantity <= 0) {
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

export function solveWeekFormulation(problem: FormulationProblem): FormulationResult {
  const algorithm = getFormulationAlgorithm(problem.algorithmId);
  if (algorithm === undefined) {
    return {
      kind: "blocked",
      unavailableNutrientIds: [],
      message: "Selected formulation algorithm is not available.",
    };
  }

  const params = resolveAlgorithmParameters(algorithm, problem.algorithmParameters);
  const zeroDoseThreshold = params[NNLS_ZERO_DOSE_THRESHOLD_PARAM] ?? 0;

  const candidates = orderCandidates(problem);
  if (candidates.length === 0) {
    return {
      kind: "blocked",
      unavailableNutrientIds: [],
      message: "Select at least one candidate fertilizer.",
    };
  }

  const targetNutrientIds = [...problem.scaledTargetMgByNutrientId.keys()];
  const unavailableBeforeSolve = findUnavailableTargetNutrients(targetNutrientIds, candidates);
  if (unavailableBeforeSolve.length > 0) {
    return {
      kind: "blocked",
      unavailableNutrientIds: unavailableBeforeSolve,
      message:
        unavailableBeforeSolve.length === 1
          ? "Target nutrient cannot be supplied by any selected candidate."
          : "Some target nutrients cannot be supplied by any selected candidate.",
    };
  }

  const positiveSet = new Set(
    [...problem.referenceDoseByFertilizerId.entries()]
      .filter(([, qty]) => qty > zeroDoseThreshold)
      .map(([id]) => id),
  );
  const path = detectFormulationPath(problem.candidateFertilizerIds, positiveSet);

  if (path === "identity") {
    const doses = computeIdentityDoses(problem, candidates, zeroDoseThreshold);
    const fittedMgByNutrientId = replayFittedNutrients(candidates, doses);
    return {
      kind: "success",
      path,
      doses,
      fittedMgByNutrientId,
      residualSumOfSquares: 0,
    };
  }

  const nutrientIds = targetNutrientIds;
  const A = buildDenseMatrixFromColumns(nutrientIds, candidates);
  const b = nutrientIds.map((id) => problem.scaledTargetMgByNutrientId.get(id) ?? 0);
  const x = nnlsLawsonHanson(A, b);
  const doses = dosesFromVector(candidates, x, zeroDoseThreshold);
  const fittedMgByNutrientId = replayFittedNutrients(candidates, doses);
  const rss = residualSumOfSquaresFromSolution(A, b, x);

  return {
    kind: "success",
    path,
    doses,
    fittedMgByNutrientId,
    residualSumOfSquares: rss,
  };
}