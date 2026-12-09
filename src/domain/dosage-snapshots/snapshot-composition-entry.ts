import type { ChemicalForm } from "../fertilizer-compositions/chemical-form";
import type { ConcentrationBase } from "../fertilizer-compositions/concentration-base";
import type { FertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";

export type SnapshotCompositionEntry = {
  readonly nutrientId: string;
  readonly declaredValue: number;
  readonly concentrationBase: ConcentrationBase;
  readonly chemicalForm: ChemicalForm;
  readonly normalizedValue: number;
  readonly normalizedBase: ConcentrationBase;
};

export function toSnapshotCompositionEntries(
  compositions: readonly FertilizerComposition[],
): SnapshotCompositionEntry[] {
  return compositions.map((entry) => ({
    nutrientId: entry.nutrientId,
    declaredValue: entry.declaredValue,
    concentrationBase: entry.concentrationBase,
    chemicalForm: entry.chemicalForm,
    normalizedValue: entry.normalizedValue,
    normalizedBase: entry.normalizedBase,
  }));
}