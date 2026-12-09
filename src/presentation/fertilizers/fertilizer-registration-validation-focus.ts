import type {
  FertilizerDetailsFieldErrors,
  NutrientCompositionFormRow,
  NutrientCompositionRowErrors,
} from "./new-fertilizer-form-model";

const DETAILS_FIELD_ORDER = [
  "name",
  "physicalState",
  "packageQuantityValue",
  "netWeightGrams",
  "waterSolubilityGramsPerLiterAt20C",
  "aqueousSolutionPhOnePercent",
  "aqueousSolutionConductivityMicrosiemensPerCm",
  "description",
] as const satisfies ReadonlyArray<keyof FertilizerDetailsFieldErrors>;

export type FertilizerValidationFocusTarget =
  | { readonly kind: "details"; readonly field: keyof FertilizerDetailsFieldErrors }
  | {
      readonly kind: "nutrient";
      readonly nutrientId: string;
      readonly field: "percent" | "chemicalForm";
    };

export function resolveFirstFertilizerValidationFocusTarget(
  detailsErrors: FertilizerDetailsFieldErrors,
  nutrientRowErrors: NutrientCompositionRowErrors,
  nutrientRows: readonly NutrientCompositionFormRow[],
): FertilizerValidationFocusTarget | null {
  for (const field of DETAILS_FIELD_ORDER) {
    if (detailsErrors[field] !== undefined) {
      return { kind: "details", field };
    }
  }

  for (const row of nutrientRows) {
    const rowErrors = nutrientRowErrors[row.nutrientId];
    if (rowErrors === undefined) {
      continue;
    }
    if (rowErrors.percent !== undefined) {
      return { kind: "nutrient", nutrientId: row.nutrientId, field: "percent" };
    }
    if (rowErrors.chemicalForm !== undefined) {
      return { kind: "nutrient", nutrientId: row.nutrientId, field: "chemicalForm" };
    }
  }

  return null;
}