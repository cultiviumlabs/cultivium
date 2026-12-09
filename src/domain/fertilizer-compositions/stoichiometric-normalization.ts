import { type ChemicalForm } from "./chemical-form";
import { type ConcentrationBase } from "./concentration-base";

/** 2 × P / P₂O₅ usando massas molares canônicas do OpenSpec. */
export const P_FROM_P2O5_FACTOR = (2 * 30.974) / 141.945;

/** 2 × K / K₂O usando massas molares canônicas do OpenSpec. */
export const K_FROM_K2O_FACTOR = (2 * 39.098) / 94.196;

export type NormalizedCompositionValue = {
  normalizedValue: number;
  normalizedBase: ConcentrationBase;
};

export function normalizeCompositionValue(
  declaredValue: number,
  concentrationBase: ConcentrationBase,
  chemicalForm: ChemicalForm,
): NormalizedCompositionValue {
  let normalizedValue = declaredValue;
  switch (chemicalForm) {
    case "P2O5":
      normalizedValue = declaredValue * P_FROM_P2O5_FACTOR;
      break;
    case "K2O":
      normalizedValue = declaredValue * K_FROM_K2O_FACTOR;
      break;
    default:
      normalizedValue = declaredValue;
      break;
  }

  return {
    normalizedValue,
    normalizedBase: concentrationBase,
  };
}