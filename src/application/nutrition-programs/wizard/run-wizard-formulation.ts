import { solveWeekFormulation, type FormulationResult, type FormulationWeekPath } from "../../../domain/nutrition-formulation";
import { getNutritionProgramDetailUseCase, type NutritionProgramDetail } from "../get-nutrition-program-detail";
import type { NutritionProgramDetailContext } from "../use-case-deps";
import { buildWeekFormulationProblem } from "./build-formulation-problem";
import type { Fertilizer } from "../../../domain/fertilizers/fertilizer";
import type { FertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import { ApplicationError } from "../../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "../nutrition-program-errors";

export type WizardWeekFormulationOutcome = {
  readonly weekId: string;
  readonly weekLabel: string;
  readonly sortOrder: number;
  readonly scaledTargetMgByNutrientId: Readonly<Record<string, number>>;
  readonly result: FormulationResult;
};

export type WizardFormulationRunResult = {
  readonly referenceProgramId: string;
  readonly wizardVolumeLiters: number;
  readonly referenceVolumeLiters: number;
  readonly weeks: readonly WizardWeekFormulationOutcome[];
};

async function loadFertilizerMaps(
  candidateFertilizerIds: readonly string[],
  context: NutritionProgramDetailContext,
): Promise<{
  fertilizersById: Map<string, Fertilizer>;
  compositionsByFertilizerId: Map<string, readonly FertilizerComposition[]>;
}> {
  const fertilizersById = new Map<string, Fertilizer>();
  const compositionsByFertilizerId = new Map<string, readonly FertilizerComposition[]>();
  for (const fertilizerId of candidateFertilizerIds) {
    const fertilizer = await context.fertilizerRepository.findById(fertilizerId);
    if (fertilizer === undefined) {
      throw new ApplicationError(
        NutritionProgramApplicationErrorCode.FERTILIZER_NOT_FOUND,
        "A selected candidate fertilizer was not found.",
      );
    }
    fertilizersById.set(fertilizerId, fertilizer);
    compositionsByFertilizerId.set(
      fertilizerId,
      await context.compositionRepository.findByFertilizerId(fertilizerId),
    );
  }
  return { fertilizersById, compositionsByFertilizerId };
}

export async function runWizardFormulationUseCase(
  input: {
    referenceProgramId: string;
    wizardVolumeLiters: number;
    candidateFertilizerIds: readonly string[];
    algorithmId: string;
    algorithmParameters: Readonly<Record<string, number>>;
  },
  context: NutritionProgramDetailContext,
): Promise<WizardFormulationRunResult> {
  if (input.wizardVolumeLiters <= 0 || !Number.isFinite(input.wizardVolumeLiters)) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.INVALID_REFERENCE_VOLUME,
      "Wizard reference volume must be a positive number.",
    );
  }
  if (input.candidateFertilizerIds.length === 0) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FORMULATION_CANDIDATES_REQUIRED,
      "Select at least one candidate fertilizer.",
    );
  }

  const detail = await getNutritionProgramDetailUseCase(input.referenceProgramId, context);
  const { fertilizersById, compositionsByFertilizerId } = await loadFertilizerMaps(
    input.candidateFertilizerIds,
    context,
  );

  const weeks: WizardWeekFormulationOutcome[] = [];
  for (const weekDetail of detail.weeks) {
    const problem = buildWeekFormulationProblem({
      weekDetail,
      referenceVolumeLiters: detail.program.referenceVolume,
      wizardVolumeLiters: input.wizardVolumeLiters,
      candidateFertilizerIds: input.candidateFertilizerIds,
      fertilizersById,
      compositionsByFertilizerId,
      algorithmId: input.algorithmId,
      algorithmParameters: input.algorithmParameters,
    });
    const scaledTargetMgByNutrientId: Record<string, number> = {};
    for (const [nutrientId, amountMg] of problem.scaledTargetMgByNutrientId) {
      scaledTargetMgByNutrientId[nutrientId] = amountMg;
    }
    weeks.push({
      weekId: weekDetail.week.id,
      weekLabel: weekDetail.week.label,
      sortOrder: weekDetail.week.sortOrder,
      scaledTargetMgByNutrientId,
      result: solveWeekFormulation(problem),
    });
  }

  return {
    referenceProgramId: input.referenceProgramId,
    wizardVolumeLiters: input.wizardVolumeLiters,
    referenceVolumeLiters: detail.program.referenceVolume,
    weeks,
  };
}

export function summarizeWeekPath(result: FormulationResult): FormulationWeekPath | "blocked" {
  if (result.kind === "blocked") {
    return "blocked";
  }
  return result.path;
}

export type { NutritionProgramDetail };