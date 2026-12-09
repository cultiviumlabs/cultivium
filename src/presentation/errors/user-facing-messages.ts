import { FertilizerCompositionApplicationErrorCode } from "../../application/fertilizer-compositions/fertilizer-composition-errors";
import { FertilizerPriceApplicationErrorCode } from "../../application/fertilizer-prices/fertilizer-price-errors";
import { FertilizerApplicationErrorCode } from "../../application/fertilizers/fertilizer-errors";
import { FertilizerPriceErrorCode } from "../../domain/fertilizer-prices/fertilizer-price-error-codes";
import { FertilizerCompositionErrorCode } from "../../domain/fertilizer-compositions/fertilizer-composition-error-codes";
import { DosageApplicationErrorCode } from "../../application/dosages/dosage-errors";
import { NutritionProgramApplicationErrorCode } from "../../application/nutrition-programs/nutrition-program-errors";
import { NutrientApplicationErrorCode } from "../../application/nutrients/nutrient-errors";
import { ApplicationError } from "../../application/shared/application-error";
import { BootstrapErrorCode } from "../../composition/bootstrap-errors";
import { DosageSnapshotErrorCode } from "../../domain/dosage-snapshots/dosage-snapshot-error-codes";
import { FertilizerErrorCode } from "../../domain/fertilizers/fertilizer";
import { NutrientErrorCode } from "../../domain/nutrients/nutrient";
import { DomainError } from "../../domain/shared/domain-error";

const DOMAIN_MESSAGES: Record<string, string> = {
  [NutrientErrorCode.ID_INVALID]: "The nutrient identifier must be a version 4 UUID.",
  [NutrientErrorCode.NAME_REQUIRED]: "Nutrient name is required.",
  [NutrientErrorCode.SYMBOL_REQUIRED]: "Chemical symbol is required.",
  [NutrientErrorCode.CATEGORY_INVALID]:
    "Category must be macronutrient, micronutrient, or beneficial.",
  [NutrientErrorCode.SYMBOL_UNKNOWN]: "Use a valid chemical symbol for an element.",
  [NutrientErrorCode.ATOMIC_MASS_INVALID]: "Atomic mass must be a finite number greater than zero.",
  [NutrientErrorCode.ID_DUPLICATE]: "A nutrient with this identifier already exists.",
  [NutrientErrorCode.SYMBOL_DUPLICATE]: "A nutrient with this chemical symbol already exists.",
  [NutrientErrorCode.NAME_DUPLICATE]: "A nutrient with this name already exists.",
  [NutrientErrorCode.ID_IMMUTABLE]: "The nutrient identifier cannot be changed after creation.",
  [NutrientErrorCode.SYMBOL_IMMUTABLE]: "The chemical symbol cannot be changed after creation.",
  [NutrientErrorCode.ATOMIC_MASS_IMMUTABLE]: "Atomic mass cannot be changed after creation.",
  [NutrientErrorCode.CREATED_AT_IMMUTABLE]: "The creation date cannot be changed.",
  [FertilizerErrorCode.NAME_REQUIRED]: "Fertilizer name is required.",
  [FertilizerErrorCode.PHYSICAL_STATE_INVALID]: "Fertilizer physical state must be solid or liquid.",
  [FertilizerErrorCode.ID_INVALID]: "The fertilizer identifier must be a version 4 UUID.",
  [FertilizerErrorCode.ID_IMMUTABLE]:
    "The fertilizer identifier cannot be changed after creation.",
  [FertilizerErrorCode.CREATED_AT_IMMUTABLE]: "The creation date cannot be changed.",
  [FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID]:
    "Declared value must be a finite number greater than or equal to zero.",
  [FertilizerCompositionErrorCode.DECLARED_PERCENT_OUT_OF_RANGE]:
    "Percent values must be between 0 and 100.",
  [FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID]:
    "Select a valid concentration base.",
  [FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID]: "Select a valid chemical form.",
  [FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE]:
    "The selected chemical form is not compatible with this nutrient.",
  [FertilizerCompositionErrorCode.NUTRIENT_SYMBOL_REQUIRED]:
    "A nutrient symbol is required to validate the chemical form.",
  [FertilizerPriceErrorCode.MONETARY_AMOUNT_INVALID]:
    "Price amount must be a finite number greater than zero.",
  [FertilizerPriceErrorCode.CURRENCY_INVALID]:
    "Use a valid ISO 4217 currency code (three uppercase letters).",
  [FertilizerPriceErrorCode.PACKAGE_CONTENT_INVALID]:
    "Package content must be a finite number greater than zero.",
  [FertilizerPriceErrorCode.PACKAGE_UNIT_INVALID]: "Select a valid package content unit.",
  [FertilizerPriceErrorCode.EFFECTIVE_DATE_INVALID]:
    "Effective date must be a calendar date (YYYY-MM-DD).",
  [DosageSnapshotErrorCode.COMPOSITION_REQUIRED]:
    "Add a valid fertilizer composition before creating a dosage.",
  [DosageSnapshotErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE]:
    "Complete the fertilizer package quantity and net weight before using it in a program.",
  [DosageSnapshotErrorCode.UNIT_PRICE_UNAVAILABLE]:
    "The fertilizer price package unit cannot be converted to the dosage unit. Use g or kg for solids, and mL or L for liquids.",
};

const APPLICATION_MESSAGES: Record<string, string> = {
  [NutrientApplicationErrorCode.NOT_FOUND]: "Nutrient was not found.",
  [NutrientApplicationErrorCode.IN_USE]: "This nutrient is in use and cannot be deleted.",
  [NutrientApplicationErrorCode.PERSIST_CONFLICT]:
    "A nutrient with the same name or chemical symbol already exists.",
  [FertilizerApplicationErrorCode.NOT_FOUND]: "Fertilizer was not found.",
  [FertilizerApplicationErrorCode.IN_USE]: "This fertilizer is in use and cannot be deleted.",
  [FertilizerApplicationErrorCode.PERSIST_CONFLICT]:
    "A fertilizer with the same name already exists.",
  [FertilizerApplicationErrorCode.NAME_DUPLICATE]:
    "A fertilizer with the same name already exists.",
  [FertilizerCompositionApplicationErrorCode.NOT_FOUND]:
    "Composition declaration was not found.",
  [FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT]:
    "Could not save the composition declaration. Please try again.",
  [FertilizerCompositionApplicationErrorCode.FERTILIZER_NOT_FOUND]:
    "Fertilizer was not found.",
  [FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND]: "Nutrient was not found.",
  [FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED]:
    "Archived nutrients cannot be used in new composition declarations.",
  [FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT]:
    "This fertilizer already has a composition declaration for this nutrient.",
  [NutritionProgramApplicationErrorCode.NOT_FOUND]: "Nutrition program was not found.",
  [NutritionProgramApplicationErrorCode.WEEK_NOT_FOUND]: "Week was not found.",
  [NutritionProgramApplicationErrorCode.RECIPE_NOT_FOUND]: "Recipe was not found.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_ALREADY_IN_PROGRAM]:
    "This fertilizer is already in the program.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_NOT_IN_PROGRAM]:
    "This fertilizer is not part of the program.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_ARCHIVED]:
    "Archived fertilizers cannot be added to a program.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_COMPOSITION_REQUIRED]:
    "Add a valid composition to the fertilizer before using it in a program.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_PACKAGE_PHYSICS_REQUIRED]:
    "Complete the fertilizer package quantity and net weight before adding it to a program.",
  [NutritionProgramApplicationErrorCode.FERTILIZER_NOT_FOUND]: "Fertilizer was not found.",
  [DosageApplicationErrorCode.DUPLICATE_FERTILIZER_IN_RECIPE]:
    "This recipe already has a dosage for that fertilizer.",
  [DosageApplicationErrorCode.RECIPE_NOT_FOUND]: "Recipe was not found.",
  [DosageApplicationErrorCode.DOSAGE_NOT_FOUND]: "Dosage was not found.",
  [DosageApplicationErrorCode.FERTILIZER_NOT_FOUND]: "Fertilizer was not found.",
  [DosageApplicationErrorCode.FERTILIZER_ARCHIVED]:
    "Archived fertilizers cannot be used in new dosages.",
  [DosageApplicationErrorCode.COMPOSITION_REQUIRED]:
    "Add a valid fertilizer composition before creating a dosage.",
  [DosageApplicationErrorCode.PACKAGE_PHYSICS_INCOMPLETE]:
    "Complete the fertilizer package quantity and net weight before creating a dosage.",
  [DosageApplicationErrorCode.SNAPSHOT_BUILD_FAILED]:
    "Could not capture dosage snapshot. Check fertilizer package, price unit, and composition.",
  [DosageApplicationErrorCode.NO_EFFECTIVE_CHANGE]:
    "No application field changed. Update quantity or reference volume to revise.",
  [FertilizerPriceApplicationErrorCode.FERTILIZER_NOT_FOUND]: "Fertilizer was not found.",
  [FertilizerPriceApplicationErrorCode.PERSIST_CONFLICT]:
    "Could not save the fertilizer price. Please try again.",
};

const BOOTSTRAP_MESSAGES: Record<string, string> = {
  [BootstrapErrorCode.STORAGE_UNAVAILABLE]:
    "Local storage is not available in this browser. Try another browser or device.",
  [BootstrapErrorCode.STORAGE_BLOCKED]:
    "Local storage is blocked by another open tab. Close other Cultivium tabs and try again.",
  [BootstrapErrorCode.STORAGE_INIT_FAILED]:
    "Could not prepare local storage. Check browser permissions and try again.",
  [BootstrapErrorCode.STORAGE_SCHEMA_INVALID]:
    "Local storage schema is invalid. Clear site data for this app and try again.",
  [BootstrapErrorCode.UNKNOWN]:
    "Could not start the application. Please refresh the page and try again.",
};

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";
const VALIDATION_FALLBACK = "The entered data is not valid.";

export function getBootstrapErrorMessage(code: string): string {
  return (
    BOOTSTRAP_MESSAGES[code] ??
    BOOTSTRAP_MESSAGES[BootstrapErrorCode.UNKNOWN] ??
    FALLBACK_MESSAGE
  );
}

export function getUserFacingErrorMessage(error: unknown): string {
  if (error instanceof ApplicationError) {
    if (error.code === DosageApplicationErrorCode.SNAPSHOT_BUILD_FAILED) {
      const domainMapped = snapshotFailureUserMessage(error.message);
      if (domainMapped !== undefined) {
        return domainMapped;
      }
    }
    return APPLICATION_MESSAGES[error.code] ?? FALLBACK_MESSAGE;
  }

  if (error instanceof DomainError) {
    return DOMAIN_MESSAGES[error.code] ?? VALIDATION_FALLBACK;
  }

  return FALLBACK_MESSAGE;
}

function snapshotFailureUserMessage(domainMessage: string): string | undefined {
  const mapped = Object.values(DOMAIN_MESSAGES).find((message) => message === domainMessage);
  if (mapped !== undefined) {
    return mapped;
  }
  if (domainMessage.includes("unit price") || domainMessage.includes("package content")) {
    return DOMAIN_MESSAGES[DosageSnapshotErrorCode.UNIT_PRICE_UNAVAILABLE];
  }
  if (domainMessage.includes("package quantity") || domainMessage.includes("net weight")) {
    return DOMAIN_MESSAGES[DosageSnapshotErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE];
  }
  if (domainMessage.includes("composition")) {
    return DOMAIN_MESSAGES[DosageSnapshotErrorCode.COMPOSITION_REQUIRED];
  }
  return undefined;
}