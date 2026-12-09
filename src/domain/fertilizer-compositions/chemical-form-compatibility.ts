import { DomainError } from "../shared/domain-error";
import { symbolsMatch } from "../shared/text";
import { type ChemicalForm } from "./chemical-form";
import { FertilizerCompositionErrorCode } from "./fertilizer-composition-error-codes";

const FORMS_BY_NUTRIENT_SYMBOL: Readonly<Record<string, readonly ChemicalForm[]>> = {
  N: ["N"],
  P: ["P", "P2O5"],
  K: ["K", "K2O"],
};

export function defaultChemicalFormForNutrientSymbol(nutrientSymbol: string): ChemicalForm {
  return allowedChemicalFormsForNutrientSymbol(nutrientSymbol)[0]!;
}

export function allowedChemicalFormsForNutrientSymbol(nutrientSymbol: string): readonly ChemicalForm[] {
  if (symbolsMatch(nutrientSymbol, "N")) {
    return FORMS_BY_NUTRIENT_SYMBOL.N!;
  }
  if (symbolsMatch(nutrientSymbol, "P")) {
    return FORMS_BY_NUTRIENT_SYMBOL.P!;
  }
  if (symbolsMatch(nutrientSymbol, "K")) {
    return FORMS_BY_NUTRIENT_SYMBOL.K!;
  }
  return ["ELEMENTAL"];
}

export function isChemicalFormCompatibleWithNutrientSymbol(
  nutrientSymbol: string,
  chemicalForm: ChemicalForm,
): boolean {
  return allowedChemicalFormsForNutrientSymbol(nutrientSymbol).includes(chemicalForm);
}

export function assertChemicalFormCompatibleWithNutrientSymbol(
  nutrientSymbol: string,
  chemicalForm: ChemicalForm,
): void {
  if (nutrientSymbol.trim().length === 0) {
    throw new DomainError(
      FertilizerCompositionErrorCode.NUTRIENT_SYMBOL_REQUIRED,
      "A nutrient symbol is required to validate the chemical form.",
    );
  }
  if (!isChemicalFormCompatibleWithNutrientSymbol(nutrientSymbol, chemicalForm)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE,
      "The selected chemical form is not compatible with this nutrient.",
    );
  }
}