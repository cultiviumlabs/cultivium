import { DomainError } from "../shared/domain-error";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import { assertChemicalFormCompatibleWithNutrientSymbol } from "./chemical-form-compatibility";
import { isChemicalForm, type ChemicalForm } from "./chemical-form";
import { type ConcentrationBase, isConcentrationBase } from "./concentration-base";
import { FertilizerCompositionErrorCode } from "./fertilizer-composition-error-codes";
import { normalizeCompositionValue } from "./stoichiometric-normalization";

export { FertilizerCompositionErrorCode } from "./fertilizer-composition-error-codes";

export type FertilizerComposition = {
  readonly id: string;
  readonly fertilizerId: string;
  readonly nutrientId: string;
  readonly declaredValue: number;
  readonly concentrationBase: ConcentrationBase;
  readonly chemicalForm: ChemicalForm;
  readonly normalizedValue: number;
  readonly normalizedBase: ConcentrationBase;
};

export type CreateFertilizerCompositionInput = {
  fertilizerId: string;
  nutrientId: string;
  nutrientSymbol: string;
  declaredValue: number;
  concentrationBase: ConcentrationBase | string;
  chemicalForm: ChemicalForm | string;
};

export type UpdateFertilizerCompositionInput = {
  declaredValue?: number;
  concentrationBase?: ConcentrationBase | string;
  chemicalForm?: ChemicalForm | string;
  nutrientSymbol: string;
};

export type FertilizerCompositionIdentity = {
  createId: () => string;
};

export type FertilizerCompositionDependencies = FertilizerCompositionIdentity;

const defaultDependencies: FertilizerCompositionDependencies = {
  createId: generateUuidV4,
};

export function resolveFertilizerCompositionDependencies(
  overrides: Partial<FertilizerCompositionDependencies> = {},
): FertilizerCompositionDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function assertValidFertilizerCompositionRecord(
  composition: FertilizerComposition,
): void {
  if (!isUuidV4(composition.id)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.ID_INVALID,
      "The composition declaration identifier must be a version 4 UUID.",
    );
  }
  if (!isUuidV4(composition.fertilizerId)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.FERTILIZER_ID_INVALID,
      "The fertilizer identifier must be a version 4 UUID.",
    );
  }
  if (!isUuidV4(composition.nutrientId)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.NUTRIENT_ID_INVALID,
      "The nutrient identifier must be a version 4 UUID.",
    );
  }
  assertDeclaredValueForBase(composition.declaredValue, composition.concentrationBase);
  if (!isConcentrationBase(composition.concentrationBase)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID,
      "Select a valid concentration base.",
    );
  }
  if (!isChemicalForm(composition.chemicalForm)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID,
      "Select a valid chemical form.",
    );
  }
  if (!isConcentrationBase(composition.normalizedBase)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID,
      "Normalized concentration base must be one of the allowed bases.",
    );
  }
  if (!Number.isFinite(composition.normalizedValue) || composition.normalizedValue < 0) {
    throw new DomainError(
      FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID,
      "Normalized value must be a finite number greater than or equal to zero.",
    );
  }
}

export function createFertilizerComposition(
  input: CreateFertilizerCompositionInput,
  dependencies: Partial<FertilizerCompositionDependencies> = {},
): FertilizerComposition {
  const env = resolveFertilizerCompositionDependencies(dependencies);

  if (!isUuidV4(input.fertilizerId)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.FERTILIZER_ID_INVALID,
      "The fertilizer identifier must be a version 4 UUID.",
    );
  }
  if (!isUuidV4(input.nutrientId)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.NUTRIENT_ID_INVALID,
      "The nutrient identifier must be a version 4 UUID.",
    );
  }

  if (typeof input.concentrationBase !== "string" || !isConcentrationBase(input.concentrationBase)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID,
      "Select a valid concentration base.",
    );
  }

  assertDeclaredValueForBase(input.declaredValue, input.concentrationBase);

  if (
    input.chemicalForm === null ||
    input.chemicalForm === undefined ||
    typeof input.chemicalForm !== "string" ||
    input.chemicalForm.trim().length === 0 ||
    !isChemicalForm(input.chemicalForm)
  ) {
    throw new DomainError(
      FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID,
      "Select a valid chemical form.",
    );
  }

  assertChemicalFormCompatibleWithNutrientSymbol(input.nutrientSymbol, input.chemicalForm);

  const normalized = normalizeCompositionValue(
    input.declaredValue,
    input.concentrationBase,
    input.chemicalForm,
  );

  const id = env.createId();
  if (!isUuidV4(id)) {
    throw new DomainError(
      FertilizerCompositionErrorCode.ID_INVALID,
      "The composition declaration identifier must be a version 4 UUID.",
    );
  }

  const composition: FertilizerComposition = {
    id,
    fertilizerId: input.fertilizerId,
    nutrientId: input.nutrientId,
    declaredValue: input.declaredValue,
    concentrationBase: input.concentrationBase,
    chemicalForm: input.chemicalForm,
    normalizedValue: normalized.normalizedValue,
    normalizedBase: normalized.normalizedBase,
  };
  assertValidFertilizerCompositionRecord(composition);
  return composition;
}

export function updateFertilizerComposition(
  current: FertilizerComposition,
  patch: UpdateFertilizerCompositionInput,
): FertilizerComposition {
  assertValidFertilizerCompositionRecord(current);
  refuseImmutableFertilizerCompositionPatch(patch);

  const declaredValue =
    patch.declaredValue === undefined ? current.declaredValue : patch.declaredValue;
  const concentrationBase =
    patch.concentrationBase === undefined ? current.concentrationBase : patch.concentrationBase;
  const chemicalForm =
    patch.chemicalForm === undefined ? current.chemicalForm : patch.chemicalForm;

  if (
    declaredValue === current.declaredValue &&
    concentrationBase === current.concentrationBase &&
    chemicalForm === current.chemicalForm
  ) {
    return current;
  }

  return createFertilizerComposition(
    {
      fertilizerId: current.fertilizerId,
      nutrientId: current.nutrientId,
      nutrientSymbol: patch.nutrientSymbol,
      declaredValue,
      concentrationBase,
      chemicalForm,
    },
    { createId: () => current.id },
  );
}

function refuseImmutableFertilizerCompositionPatch(
  patch: UpdateFertilizerCompositionInput,
): void {
  const record = patch as Record<string, unknown>;
  if ("id" in record) {
    throw new DomainError(
      FertilizerCompositionErrorCode.ID_IMMUTABLE,
      "The composition declaration identifier cannot be changed after creation.",
    );
  }
  if ("fertilizerId" in record) {
    throw new DomainError(
      FertilizerCompositionErrorCode.FERTILIZER_ID_IMMUTABLE,
      "The fertilizer on a composition declaration cannot be changed after creation.",
    );
  }
  if ("nutrientId" in record) {
    throw new DomainError(
      FertilizerCompositionErrorCode.NUTRIENT_ID_IMMUTABLE,
      "The nutrient on a composition declaration cannot be changed after creation.",
    );
  }
}

function assertDeclaredValue(declaredValue: number): void {
  if (!Number.isFinite(declaredValue) || declaredValue < 0) {
    throw new DomainError(
      FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID,
      "Declared value must be a finite number greater than or equal to zero.",
    );
  }
}

function assertDeclaredValueForBase(
  declaredValue: number,
  concentrationBase: ConcentrationBase,
): void {
  assertDeclaredValue(declaredValue);
  if (
    (concentrationBase === "PERCENT_MASS_MASS" ||
      concentrationBase === "PERCENT_MASS_VOLUME") &&
    declaredValue > 100
  ) {
    throw new DomainError(
      FertilizerCompositionErrorCode.DECLARED_PERCENT_OUT_OF_RANGE,
      "Percent values must be between 0 and 100.",
    );
  }
}