import type { Fertilizer } from "../../../domain/fertilizers/fertilizer";
import type { FertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import {
  aggregateReferencePositiveDoses,
  buildCoefficientColumnAtWizardVolume,
  scaleNutrientTargetsToWizardVolume,
  type FormulationProblem,
} from "../../../domain/nutrition-formulation";
import type { ProgramWeekDetail } from "../get-nutrition-program-detail";

export function buildWeekFormulationProblem(input: {
  weekDetail: ProgramWeekDetail;
  referenceVolumeLiters: number;
  wizardVolumeLiters: number;
  candidateFertilizerIds: readonly string[];
  fertilizersById: ReadonlyMap<string, Fertilizer>;
  compositionsByFertilizerId: ReadonlyMap<string, readonly FertilizerComposition[]>;
  algorithmId: string;
  algorithmParameters: Readonly<Record<string, number>>;
}): FormulationProblem {
  const { weekDetail, referenceVolumeLiters, wizardVolumeLiters } = input;
  const scaledTargetMgByNutrientId = scaleNutrientTargetsToWizardVolume(
    weekDetail.recipe.nutrientDeliveries,
    referenceVolumeLiters,
    wizardVolumeLiters,
  );

  const referenceDoseRows = weekDetail.dosages.map((entry) => ({
    fertilizerId: entry.dosage.fertilizerId,
    quantity: entry.dosage.quantity,
  }));
  const { doseByFertilizerId: referenceDoseByFertilizerId } =
    aggregateReferencePositiveDoses(referenceDoseRows);

  const candidates = input.candidateFertilizerIds
    .map((fertilizerId) => {
      const fertilizer = input.fertilizersById.get(fertilizerId);
      const compositions = input.compositionsByFertilizerId.get(fertilizerId);
      if (fertilizer === undefined || compositions === undefined) {
        return undefined;
      }
      return buildCoefficientColumnAtWizardVolume(fertilizer, compositions, wizardVolumeLiters);
    })
    .filter((column): column is NonNullable<typeof column> => column !== undefined);

  return {
    wizardVolumeLiters,
    referenceVolumeLiters,
    scaledTargetMgByNutrientId,
    referenceDoseByFertilizerId,
    candidateFertilizerIds: input.candidateFertilizerIds,
    candidates,
    algorithmId: input.algorithmId,
    algorithmParameters: input.algorithmParameters,
  };
}