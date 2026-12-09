import type { CreateNutrientInput, Nutrient, UpdateNutrientInput } from "../../domain/nutrients/nutrient";
import { NutrientErrorCode } from "../../domain/nutrients/nutrient";
import { lookupAtomicMass, STANDARD_ATOMIC_MASSES } from "../../domain/nutrients/atomic-mass-table";
import { isNutrientCategory, type NutrientCategory } from "../../domain/nutrients/category";
import { persistChemicalSymbol } from "../../domain/shared/text";
import { ApplicationError } from "../../application/shared/application-error";
import { NutrientApplicationErrorCode } from "../../application/nutrients/nutrient-errors";
import { DomainError } from "../../domain/shared/domain-error";
import { formatAtomicMass, NUTRIENT_CATEGORIES } from "./nutrient-list-model";

export type NutrientFormState = {
  readonly name: string;
  readonly symbol: string;
  readonly category: NutrientCategory;
  readonly description: string;
};

export type NutrientFormFieldErrors = Partial<
  Record<"name" | "symbol" | "category" | "description", string>
>;

export const emptyNutrientFormState: NutrientFormState = {
  name: "",
  symbol: "",
  category: NUTRIENT_CATEGORIES[0],
  description: "",
};

export function mapNutrientToForm(nutrient: Nutrient): NutrientFormState {
  return {
    name: nutrient.name,
    symbol: nutrient.symbol,
    category: nutrient.category,
    description: nutrient.description ?? "",
  };
}

export function previewAtomicMassForSymbol(symbol: string): number | undefined {
  const normalized = persistChemicalSymbol(symbol);
  if (normalized.length === 0) {
    return undefined;
  }
  return lookupAtomicMass(normalized, STANDARD_ATOMIC_MASSES);
}

export function formatAtomicMassPreview(symbol: string): string | null {
  const mass = previewAtomicMassForSymbol(symbol);
  if (mass === undefined) {
    return null;
  }
  return `${formatAtomicMass(mass)} g/mol`;
}

export function validateNutrientCreateForm(state: NutrientFormState): NutrientFormFieldErrors {
  const errors: NutrientFormFieldErrors = {};
  if (state.name.trim().length === 0) {
    errors.name = "Nutrient name is required.";
  }
  if (state.symbol.trim().length === 0) {
    errors.symbol = "Chemical symbol is required.";
  } else if (previewAtomicMassForSymbol(state.symbol) === undefined) {
    errors.symbol = "Use a valid chemical symbol for an element.";
  }
  if (!isNutrientCategory(state.category)) {
    errors.category = "Category must be macronutrient, micronutrient, or beneficial.";
  }
  return errors;
}

export function validateNutrientEditForm(state: NutrientFormState): NutrientFormFieldErrors {
  const errors: NutrientFormFieldErrors = {};
  if (state.name.trim().length === 0) {
    errors.name = "Nutrient name is required.";
  }
  if (!isNutrientCategory(state.category)) {
    errors.category = "Category must be macronutrient, micronutrient, or beneficial.";
  }
  return errors;
}

export function buildCreateNutrientInput(state: NutrientFormState): CreateNutrientInput {
  const description = state.description.trim();
  return {
    name: state.name,
    symbol: state.symbol,
    category: state.category,
    ...(description.length > 0 ? { description } : { description: null }),
  };
}

export function buildUpdateNutrientInput(state: NutrientFormState): UpdateNutrientInput {
  const description = state.description.trim();
  return {
    name: state.name,
    category: state.category,
    description: description.length > 0 ? description : null,
  };
}

export type NutrientSubmitErrorResolution = {
  readonly fieldErrors?: NutrientFormFieldErrors;
  readonly formMessage?: string;
};

export function resolveNutrientSubmitErrors(error: unknown): NutrientSubmitErrorResolution {
  if (error instanceof DomainError) {
    switch (error.code) {
      case NutrientErrorCode.NAME_REQUIRED:
        return { fieldErrors: { name: "Nutrient name is required." } };
      case NutrientErrorCode.SYMBOL_REQUIRED:
        return { fieldErrors: { symbol: "Chemical symbol is required." } };
      case NutrientErrorCode.SYMBOL_UNKNOWN:
        return { fieldErrors: { symbol: "Use a valid chemical symbol for an element." } };
      case NutrientErrorCode.CATEGORY_INVALID:
        return {
          fieldErrors: {
            category: "Category must be macronutrient, micronutrient, or beneficial.",
          },
        };
      case NutrientErrorCode.NAME_DUPLICATE:
        return { fieldErrors: { name: "A nutrient with this name already exists." } };
      case NutrientErrorCode.SYMBOL_DUPLICATE:
        return { fieldErrors: { symbol: "A nutrient with this chemical symbol already exists." } };
      default:
        return {};
    }
  }
  if (error instanceof ApplicationError) {
    if (error.code === NutrientApplicationErrorCode.PERSIST_CONFLICT) {
      return {
        formMessage: "A nutrient with the same name or chemical symbol already exists.",
      };
    }
    if (error.code === NutrientApplicationErrorCode.NOT_FOUND) {
      return { formMessage: "Nutrient was not found." };
    }
  }
  return {};
}