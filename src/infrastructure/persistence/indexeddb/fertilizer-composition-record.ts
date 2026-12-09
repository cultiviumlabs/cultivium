import type { FertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";

export type PersistedFertilizerCompositionRecord = FertilizerComposition & {
  readonly fertilizerNutrientPair: [string, string];
};

export function fertilizerNutrientPairKey(
  fertilizerId: string,
  nutrientId: string,
): [string, string] {
  return [fertilizerId, nutrientId];
}

export function toPersistedFertilizerCompositionRecord(
  composition: FertilizerComposition,
): PersistedFertilizerCompositionRecord {
  return {
    ...composition,
    fertilizerNutrientPair: fertilizerNutrientPairKey(
      composition.fertilizerId,
      composition.nutrientId,
    ),
  };
}

export function toFertilizerComposition(
  record: PersistedFertilizerCompositionRecord,
): FertilizerComposition {
  const { fertilizerNutrientPair: _pair, ...composition } = record;
  return composition;
}