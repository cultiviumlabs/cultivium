import type { Fertilizer } from "../fertilizers/fertilizer";
import type { FertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";
import { resolveFertilizerPlanningQuantityUnit } from "../fertilizers/fertilizer-planning-quantity-unit";
import { toSnapshotCompositionEntries } from "../dosage-snapshots/snapshot-composition-entry";
import {
  computeDosageNutrientDeliveries,
  type DosageNutrientDeliveryInput,
} from "../recipe-nutrient-delivery/compute-recipe-nutrient-delivery";
import type { FormulationCandidateColumn } from "./types";

export function fertilizerToDeliveryInput(
  fertilizer: Fertilizer,
  compositions: readonly FertilizerComposition[],
  quantity: number,
): DosageNutrientDeliveryInput | undefined {
  const {
    packageQuantityValue,
    packageQuantityUnit,
    netWeightGrams,
  } = fertilizer;
  if (
    packageQuantityValue === undefined ||
    packageQuantityUnit === undefined ||
    netWeightGrams === undefined
  ) {
    return undefined;
  }
  return {
    quantity,
    quantityUnit: resolveFertilizerPlanningQuantityUnit(fertilizer),
    compositionEntries: toSnapshotCompositionEntries(compositions),
    physicalState: fertilizer.physicalState,
    packageQuantityValue,
    packageQuantityUnit,
    netWeightGrams,
  };
}

export function buildCoefficientColumnAtWizardVolume(
  fertilizer: Fertilizer,
  compositions: readonly FertilizerComposition[],
  wizardVolumeLiters: number,
): FormulationCandidateColumn | undefined {
  const deliveryInput = fertilizerToDeliveryInput(fertilizer, compositions, 1);
  if (deliveryInput === undefined) {
    return undefined;
  }
  const { amounts, blocked } = computeDosageNutrientDeliveries(wizardVolumeLiters, deliveryInput);
  return {
    fertilizerId: fertilizer.id,
    quantityUnit: deliveryInput.quantityUnit,
    unitColumnMgByNutrientId: amounts,
    unavailableNutrientIds: blocked,
  };
}