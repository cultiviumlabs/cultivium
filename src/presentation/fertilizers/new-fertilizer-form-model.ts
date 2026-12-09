import {
  allowedChemicalFormsForNutrientSymbol,
  defaultChemicalFormForNutrientSymbol,
} from "../../domain/fertilizer-compositions/chemical-form-compatibility";
import type { ChemicalForm } from "../../domain/fertilizer-compositions/chemical-form";
import { type ConcentrationBase } from "../../domain/fertilizer-compositions/concentration-base";
import {
  createFertilizerComposition,
  FertilizerCompositionErrorCode,
  normalizeCompositionValue,
} from "../../domain/fertilizer-compositions";
import type { CreateFertilizerWithCompositionsInput } from "../../application/fertilizers/create-fertilizer-with-compositions";
import type { UpdateFertilizerWithCompositionsInput } from "../../application/fertilizers/update-fertilizer-with-compositions";
import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import {
  createFertilizer,
  FertilizerErrorCode,
  type Fertilizer,
} from "../../domain/fertilizers/fertilizer";
import { resolveDerivedDensityGramsPerLiter } from "../../domain/fertilizers/derived-density-grams-per-liter";
import { packageQuantityUnitForPhysicalState } from "../../domain/fertilizers/fertilizer-package-quantity-unit";
import {
  FERTILIZER_PHYSICAL_STATES,
  type FertilizerPhysicalState,
} from "../../domain/fertilizers/fertilizer-physical-state";
import { symbolsMatch } from "../../domain/shared/text";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import { ApplicationError } from "../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../application/fertilizers/fertilizer-errors";
import { FertilizerCompositionApplicationErrorCode } from "../../application/fertilizer-compositions/fertilizer-composition-errors";
import { DomainError } from "../../domain/shared/domain-error";
import { formatDisplayNumber } from "../format/format-display-number";

const VALIDATION_FERTILIZER_ID = "00000000-0000-4000-8000-000000000099";
const VALIDATION_NUTRIENT_ID = "00000000-0000-4000-8000-000000000098";

export const FERTILIZER_NUTRIENT_DECLARATION_BASE: ConcentrationBase = "PERCENT_MASS_MASS";

export const FERTILIZER_PHYSICAL_STATE_LABELS: Record<FertilizerPhysicalState, string> = {
  SOLID: "Solid",
  LIQUID: "Liquid",
};

const NUTRIENT_FORM_ORDER_SYMBOLS = ["N", "P", "K", "Ca", "Mg"] as const;

export type FertilizerDetailsFormState = {
  readonly name: string;
  readonly description: string;
  readonly physicalState: FertilizerPhysicalState;
  readonly packageQuantityValue: string;
  readonly netWeightGrams: string;
  readonly waterSolubilityGramsPerLiterAt20C: string;
  readonly aqueousSolutionPhOnePercent: string;
  readonly aqueousSolutionConductivityMicrosiemensPerCm: string;
};

export type NutrientCompositionFormRow = {
  readonly nutrientId: string;
  readonly nutrientName: string;
  readonly nutrientSymbol: string;
  readonly percent: string;
  readonly chemicalForm: ChemicalForm;
  readonly compositionId?: string;
  readonly lockedArchived: boolean;
};

export type NutrientCompositionRowErrors = Partial<
  Record<string, { readonly percent?: string; readonly chemicalForm?: string }>
>;

export type CompositionEditorFormState = {
  readonly nutrientId: string;
  readonly declaredValue: string;
  readonly concentrationBase: "" | ConcentrationBase;
  readonly chemicalForm: "" | ChemicalForm;
};

export type CompositionDraftLine = {
  readonly clientId: string;
  readonly compositionId?: string;
  readonly nutrientId: string;
  readonly nutrientName: string;
  readonly nutrientSymbol: string;
  readonly declaredValue: number;
  readonly concentrationBase: ConcentrationBase;
  readonly chemicalForm: ChemicalForm;
  readonly normalizedValue: number;
  readonly normalizedBase: ConcentrationBase;
};

export type FertilizerDetailsFieldErrors = Partial<
  Record<
    | "name"
    | "description"
    | "physicalState"
    | "packageQuantityValue"
    | "netWeightGrams"
    | "waterSolubilityGramsPerLiterAt20C"
    | "aqueousSolutionPhOnePercent"
    | "aqueousSolutionConductivityMicrosiemensPerCm",
    string
  >
>;

export type CompositionEditorFieldErrors = Partial<
  Record<
    "nutrientId" | "declaredValue" | "concentrationBase" | "chemicalForm" | "duplicateNutrient",
    string
  >
>;

export const emptyFertilizerDetailsFormState = (): FertilizerDetailsFormState => ({
  name: "",
  description: "",
  physicalState: "SOLID",
  packageQuantityValue: "",
  netWeightGrams: "",
  waterSolubilityGramsPerLiterAt20C: "",
  aqueousSolutionPhOnePercent: "",
  aqueousSolutionConductivityMicrosiemensPerCm: "",
});

export const emptyCompositionEditorFormState = (): CompositionEditorFormState => ({
  nutrientId: "",
  declaredValue: "",
  concentrationBase: "",
  chemicalForm: "",
});

export const CONCENTRATION_BASE_LABELS: Record<ConcentrationBase, string> = {
  PERCENT_MASS_MASS: "% mass/mass (0–100)",
  PERCENT_MASS_VOLUME: "% mass/volume (0–100)",
  G_PER_L: "g/L",
  MG_PER_L: "mg/L",
};

export const CHEMICAL_FORM_LABELS: Record<ChemicalForm, string> = {
  N: "N",
  P: "P (elemental)",
  P2O5: "P₂O₅",
  K: "K (elemental)",
  K2O: "K₂O",
  ELEMENTAL: "Elemental",
};

export function sortNutrientsForCompositionForm(
  nutrients: readonly Nutrient[],
): Nutrient[] {
  return [...nutrients].sort(compareNutrientsForCompositionForm);
}

export function compareNutrientsForCompositionForm(left: Nutrient, right: Nutrient): number {
  const leftPriority = nutrientFormOrderPriority(left.symbol);
  const rightPriority = nutrientFormOrderPriority(right.symbol);
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }
  return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
}

function nutrientFormOrderPriority(symbol: string): number {
  const index = NUTRIENT_FORM_ORDER_SYMBOLS.findIndex((entry) => symbolsMatch(symbol, entry));
  return index === -1 ? NUTRIENT_FORM_ORDER_SYMBOLS.length : index;
}

export function nutrientsForCompositionForm(
  nutrients: readonly Nutrient[],
  existingCompositionNutrientIds: ReadonlySet<string>,
): readonly Nutrient[] {
  return sortNutrientsForCompositionForm(
    nutrients.filter(
      (nutrient) => !nutrient.isArchived || existingCompositionNutrientIds.has(nutrient.id),
    ),
  );
}

export function buildNutrientCompositionFormRows(
  nutrients: readonly Nutrient[],
  existingLines: readonly CompositionDraftLine[] = [],
): NutrientCompositionFormRow[] {
  const lineByNutrientId = new Map(existingLines.map((line) => [line.nutrientId, line]));
  const existingIds = new Set(existingLines.map((line) => line.nutrientId));
  const catalog = nutrientsForCompositionForm(nutrients, existingIds);

  return catalog.map((nutrient) => {
    const existing = lineByNutrientId.get(nutrient.id);
    const chemicalForm =
      existing?.chemicalForm ?? defaultChemicalFormForNutrientSymbol(nutrient.symbol);
    return {
      nutrientId: nutrient.id,
      nutrientName: nutrient.name,
      nutrientSymbol: nutrient.symbol,
      percent:
        existing !== undefined ? formatCompositionNumber(existing.declaredValue) : "",
      chemicalForm,
      ...(existing?.compositionId !== undefined ? { compositionId: existing.compositionId } : {}),
      lockedArchived: nutrient.isArchived,
    };
  });
}

export function updateNutrientCompositionRow(
  rows: readonly NutrientCompositionFormRow[],
  nutrientId: string,
  patch: Partial<Pick<NutrientCompositionFormRow, "percent" | "chemicalForm">>,
): NutrientCompositionFormRow[] {
  return rows.map((row) => (row.nutrientId === nutrientId ? { ...row, ...patch } : row));
}

export function compositionRowsToDraftLines(
  rows: readonly NutrientCompositionFormRow[],
): CompositionDraftLine[] {
  const lines: CompositionDraftLine[] = [];

  for (const row of rows) {
    const declaredValue = parseFiniteNumberInput(row.percent);
    if (declaredValue === undefined || declaredValue <= 0) {
      continue;
    }

    const normalized = normalizeCompositionValue(
      declaredValue,
      FERTILIZER_NUTRIENT_DECLARATION_BASE,
      row.chemicalForm,
    );

    lines.push({
      clientId: row.compositionId ?? row.nutrientId,
      ...(row.compositionId !== undefined ? { compositionId: row.compositionId } : {}),
      nutrientId: row.nutrientId,
      nutrientName: row.nutrientName,
      nutrientSymbol: row.nutrientSymbol,
      declaredValue,
      concentrationBase: FERTILIZER_NUTRIENT_DECLARATION_BASE,
      chemicalForm: row.chemicalForm,
      normalizedValue: normalized.normalizedValue,
      normalizedBase: normalized.normalizedBase,
    });
  }

  return lines;
}

export function validateNutrientCompositionRows(
  rows: readonly NutrientCompositionFormRow[],
  nutrients: readonly Nutrient[],
): NutrientCompositionRowErrors {
  const errors: NutrientCompositionRowErrors = {};

  for (const row of rows) {
    const trimmed = row.percent.trim();
    if (trimmed.length === 0) {
      continue;
    }

    const declaredValue = parseFiniteNumberInput(row.percent);
    if (declaredValue === undefined) {
      errors[row.nutrientId] = {
        ...errors[row.nutrientId],
        percent: "Enter a valid percentage.",
      };
      continue;
    }
    if (declaredValue < 0 || declaredValue > 100) {
      errors[row.nutrientId] = {
        ...errors[row.nutrientId],
        percent: "Percent values must be between 0 and 100.",
      };
      continue;
    }
    if (declaredValue <= 0) {
      continue;
    }

    const nutrient = nutrients.find((item) => item.id === row.nutrientId);
    if (nutrient === undefined) {
      errors[row.nutrientId] = {
        ...errors[row.nutrientId],
        percent: "Nutrient was not found.",
      };
      continue;
    }

    try {
      createFertilizerComposition(
        {
          fertilizerId: VALIDATION_FERTILIZER_ID,
          nutrientId: nutrient.id,
          nutrientSymbol: nutrient.symbol,
          declaredValue,
          concentrationBase: FERTILIZER_NUTRIENT_DECLARATION_BASE,
          chemicalForm: row.chemicalForm,
        },
        { createId: () => VALIDATION_NUTRIENT_ID },
      );
    } catch (error) {
      const fieldErrors: { percent?: string; chemicalForm?: string } =
        errors[row.nutrientId] ?? {};
      if (error instanceof DomainError) {
        if (
          error.code === FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID ||
          error.code === FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE
        ) {
          fieldErrors.chemicalForm = mapDomainErrorMessage(error.code);
        } else {
          fieldErrors.percent = mapDomainErrorMessage(error.code);
        }
      } else {
        fieldErrors.percent = "The entered data is not valid.";
      }
      errors[row.nutrientId] = fieldErrors;
    }
  }

  return errors;
}

export function selectableNutrientsForComposition(
  nutrients: readonly Nutrient[],
): readonly Nutrient[] {
  return nutrients
    .filter((nutrient) => !nutrient.isArchived)
    .sort((left, right) =>
      left.name.localeCompare(right.name, "en", { sensitivity: "base" }),
    );
}

export function nutrientOptionsForCompositionEditor(
  nutrients: readonly Nutrient[],
  editingLine: CompositionDraftLine | undefined,
): readonly Nutrient[] {
  const active = selectableNutrientsForComposition(nutrients);
  if (editingLine === undefined) {
    return active;
  }

  const preservedArchived = nutrients.find(
    (nutrient) => nutrient.id === editingLine.nutrientId && nutrient.isArchived,
  );
  if (preservedArchived === undefined) {
    return active;
  }

  if (active.some((nutrient) => nutrient.id === preservedArchived.id)) {
    return active;
  }

  return [...active, preservedArchived].sort((left, right) =>
    left.name.localeCompare(right.name, "en", { sensitivity: "base" }),
  );
}

export function mapFertilizerToDetailsForm(fertilizer: Fertilizer): FertilizerDetailsFormState {
  return {
    name: fertilizer.name,
    description: fertilizer.description ?? "",
    physicalState: fertilizer.physicalState,
    packageQuantityValue:
      fertilizer.packageQuantityValue !== undefined
        ? formatCompositionNumber(fertilizer.packageQuantityValue)
        : "",
    netWeightGrams:
      fertilizer.netWeightGrams !== undefined
        ? formatCompositionNumber(fertilizer.netWeightGrams)
        : "",
    waterSolubilityGramsPerLiterAt20C:
      fertilizer.waterSolubilityGramsPerLiterAt20C !== undefined
        ? formatCompositionNumber(fertilizer.waterSolubilityGramsPerLiterAt20C)
        : "",
    aqueousSolutionPhOnePercent:
      fertilizer.aqueousSolutionPhOnePercent !== undefined
        ? formatCompositionNumber(fertilizer.aqueousSolutionPhOnePercent)
        : "",
    aqueousSolutionConductivityMicrosiemensPerCm:
      fertilizer.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
        ? formatCompositionNumber(fertilizer.aqueousSolutionConductivityMicrosiemensPerCm)
        : "",
  };
}

export function formatDerivedDensityFromDetails(
  details: FertilizerDetailsFormState,
): string | null {
  const packageQuantityValue = parseFiniteNumberInput(details.packageQuantityValue);
  const netWeightGrams = parseFiniteNumberInput(details.netWeightGrams);
  if (packageQuantityValue === undefined || netWeightGrams === undefined) {
    return null;
  }
  const density = resolveDerivedDensityGramsPerLiter({
    physicalState: details.physicalState,
    physicalPropertiesStatus: "COMPLETE",
    packageQuantityValue,
    packageQuantityUnit: packageQuantityUnitForPhysicalState(details.physicalState),
    netWeightGrams,
  });
  if (density === undefined) {
    return null;
  }
  return `${formatCompositionNumber(density)} g/L`;
}

export function applyPhysicalStateChangeToDetails(
  details: FertilizerDetailsFormState,
  physicalState: FertilizerPhysicalState,
): FertilizerDetailsFormState {
  const netWeight =
    physicalState === "SOLID" && details.packageQuantityValue.trim().length > 0
      ? details.packageQuantityValue
      : physicalState === "SOLID"
        ? ""
        : details.netWeightGrams;
  return {
    ...details,
    physicalState,
    packageQuantityValue: details.packageQuantityValue,
    netWeightGrams: netWeight,
    waterSolubilityGramsPerLiterAt20C:
      physicalState === "LIQUID" ? "" : details.waterSolubilityGramsPerLiterAt20C,
  };
}

export function syncSolidNetWeightFromPackage(
  details: FertilizerDetailsFormState,
  packageQuantityValue: string,
): FertilizerDetailsFormState {
  if (details.physicalState !== "SOLID") {
    return { ...details, packageQuantityValue };
  }
  return {
    ...details,
    packageQuantityValue,
    netWeightGrams: packageQuantityValue,
  };
}

export function mapCompositionsToDraftLines(
  compositions: readonly FertilizerComposition[],
  nutrients: readonly Nutrient[],
): CompositionDraftLine[] {
  const nutrientById = new Map(nutrients.map((nutrient) => [nutrient.id, nutrient]));

  return compositions.map((composition) => {
    const nutrient = nutrientById.get(composition.nutrientId);
    if (nutrient === undefined) {
      throw new Error("Nutrient was not found for a composition declaration.");
    }

    return {
      clientId: composition.id,
      compositionId: composition.id,
      nutrientId: composition.nutrientId,
      nutrientName: nutrient.name,
      nutrientSymbol: nutrient.symbol,
      declaredValue: composition.declaredValue,
      concentrationBase: composition.concentrationBase,
      chemicalForm: composition.chemicalForm,
      normalizedValue: composition.normalizedValue,
      normalizedBase: composition.normalizedBase,
    };
  });
}

export function formatCompositionNumber(value: number): string {
  return formatDisplayNumber(value, { maximumFractionDigits: 8, useGrouping: false });
}

export function resolveAllowedChemicalForms(nutrientSymbol: string): readonly ChemicalForm[] {
  return allowedChemicalFormsForNutrientSymbol(nutrientSymbol);
}

export function parseFiniteNumberInput(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  return parsed;
}

function parseOptionalWholeNumberInput(raw: string | undefined): number | null | undefined {
  const trimmed = (raw ?? "").trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return null;
  }
  return parsed;
}

export function validateFertilizerDetailsForm(
  state: FertilizerDetailsFormState,
): FertilizerDetailsFieldErrors {
  const errors: FertilizerDetailsFieldErrors = {};
  const packageQuantityValue = parseFiniteNumberInput(state.packageQuantityValue);
  const netWeightGrams = parseFiniteNumberInput(state.netWeightGrams);
  const waterSolubility = parseOptionalWholeNumberInput(state.waterSolubilityGramsPerLiterAt20C);
  const aqueousPh = parseFiniteNumberInput(state.aqueousSolutionPhOnePercent);
  const conductivity = parseOptionalWholeNumberInput(
    state.aqueousSolutionConductivityMicrosiemensPerCm,
  );
  if (packageQuantityValue === undefined) {
    errors.packageQuantityValue = "Enter a valid package quantity.";
  }
  if (netWeightGrams === undefined) {
    errors.netWeightGrams = "Enter a valid net weight in grams.";
  }
  if (waterSolubility === null) {
    errors.waterSolubilityGramsPerLiterAt20C =
      "Water solubility must be a whole number of grams per liter.";
  }
  if (
    state.aqueousSolutionPhOnePercent.trim().length > 0 &&
    aqueousPh === undefined
  ) {
    errors.aqueousSolutionPhOnePercent = "Enter a valid pH between 0 and 14.";
  }
  if (conductivity === null) {
    errors.aqueousSolutionConductivityMicrosiemensPerCm =
      "Electrical conductivity must be a whole number of microsiemens per centimeter.";
  }
  if (
    errors.packageQuantityValue !== undefined ||
    errors.netWeightGrams !== undefined ||
    errors.waterSolubilityGramsPerLiterAt20C !== undefined ||
    errors.aqueousSolutionPhOnePercent !== undefined ||
    errors.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
  ) {
    return errors;
  }
  try {
    createFertilizer(
      {
        name: state.name,
        description: state.description,
        physicalState: state.physicalState,
        packageQuantityValue: packageQuantityValue!,
        packageQuantityUnit: packageQuantityUnitForPhysicalState(state.physicalState),
        netWeightGrams: netWeightGrams!,
        waterSolubilityGramsPerLiterAt20C: waterSolubility,
        aqueousSolutionPhOnePercent: aqueousPh,
        aqueousSolutionConductivityMicrosiemensPerCm: conductivity,
      },
      {
        createId: () => VALIDATION_FERTILIZER_ID,
        now: () => new Date("2020-01-01T00:00:00.000Z"),
      },
    );
  } catch (error) {
    assignFertilizerDetailsError(errors, error);
  }
  return errors;
}

export function validateCompositionEditor(
  state: CompositionEditorFormState,
  nutrients: readonly Nutrient[],
  existingLines: readonly CompositionDraftLine[],
  editingClientId?: string,
): CompositionEditorFieldErrors {
  const errors: CompositionEditorFieldErrors = {};
  const nutrient = nutrients.find((item) => item.id === state.nutrientId);
  if (state.nutrientId.length === 0) {
    errors.nutrientId = "Select a nutrient.";
    return errors;
  }
  if (nutrient === undefined) {
    errors.nutrientId = "Nutrient was not found.";
    return errors;
  }
  const editingLine =
    editingClientId === undefined
      ? undefined
      : existingLines.find((line) => line.clientId === editingClientId);

  const preservesArchivedDeclaration =
    editingLine !== undefined &&
    editingLine.nutrientId === state.nutrientId &&
    editingLine.compositionId !== undefined &&
    nutrient.isArchived;

  if (nutrient.isArchived && !preservesArchivedDeclaration) {
    errors.nutrientId = "Archived nutrients cannot be used in new composition declarations.";
    return errors;
  }

  const duplicate = existingLines.some(
    (line) =>
      line.nutrientId === state.nutrientId &&
      (editingClientId === undefined || line.clientId !== editingClientId),
  );
  if (duplicate) {
    errors.duplicateNutrient =
      "This fertilizer already has a composition declaration for this nutrient.";
    errors.nutrientId = errors.duplicateNutrient;
    return errors;
  }

  const declaredValue = parseFiniteNumberInput(state.declaredValue);
  if (declaredValue === undefined) {
    errors.declaredValue = "Enter a valid declared value.";
    return errors;
  }

  if (state.concentrationBase === "") {
    errors.concentrationBase = "Select a concentration base.";
    return errors;
  }

  if (state.chemicalForm === "") {
    errors.chemicalForm = "Select a chemical form.";
    return errors;
  }

  try {
    createFertilizerComposition(
      {
        fertilizerId: VALIDATION_FERTILIZER_ID,
        nutrientId: nutrient.id,
        nutrientSymbol: nutrient.symbol,
        declaredValue,
        concentrationBase: state.concentrationBase,
        chemicalForm: state.chemicalForm,
      },
      {
        createId: () => VALIDATION_NUTRIENT_ID,
      },
    );
    return errors;
  } catch (error) {
    assignCompositionEditorError(errors, error);
    return errors;
  }
}

export function buildCompositionDraftLine(
  clientId: string,
  state: CompositionEditorFormState,
  nutrients: readonly Nutrient[],
): CompositionDraftLine {
  const nutrient = nutrients.find((item) => item.id === state.nutrientId);
  if (nutrient === undefined) {
    throw new Error("Nutrient is required to build a composition draft line.");
  }
  const declaredValue = parseFiniteNumberInput(state.declaredValue);
  if (declaredValue === undefined || state.concentrationBase === "" || state.chemicalForm === "") {
    throw new Error("Composition editor state is incomplete.");
  }

  const normalized = normalizeCompositionValue(
    declaredValue,
    state.concentrationBase,
    state.chemicalForm,
  );

  return {
    clientId,
    nutrientId: nutrient.id,
    nutrientName: nutrient.name,
    nutrientSymbol: nutrient.symbol,
    declaredValue,
    concentrationBase: state.concentrationBase,
    chemicalForm: state.chemicalForm,
    normalizedValue: normalized.normalizedValue,
    normalizedBase: normalized.normalizedBase,
  };
}

export function resolveNutrientRowNormalizationPreview(
  row: NutrientCompositionFormRow,
  nutrients: readonly Nutrient[],
):
  | { status: "hidden" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      normalizedValue: number;
      normalizedBase: ConcentrationBase;
    } {
  return resolveCompositionEditorNormalizationPreview(
    {
      nutrientId: row.nutrientId,
      declaredValue: row.percent,
      concentrationBase: FERTILIZER_NUTRIENT_DECLARATION_BASE,
      chemicalForm: row.chemicalForm,
    },
    nutrients,
  );
}

export function formatNutrientRowNormalizationPreview(
  preview: ReturnType<typeof resolveNutrientRowNormalizationPreview>,
): string | null {
  if (preview.status !== "ready") {
    return null;
  }
  const baseLabel =
    preview.normalizedBase === "PERCENT_MASS_MASS"
      ? "% m/m"
      : CONCENTRATION_BASE_LABELS[preview.normalizedBase];
  return `Normalized: ${formatCompositionNumber(preview.normalizedValue)} ${baseLabel} (elemental equivalent)`;
}

export function resolveCompositionEditorNormalizationPreview(
  state: CompositionEditorFormState,
  nutrients: readonly Nutrient[],
):
  | { status: "hidden" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      normalizedValue: number;
      normalizedBase: ConcentrationBase;
    } {
  const declaredValue = parseFiniteNumberInput(state.declaredValue);
  if (
    state.nutrientId === "" ||
    declaredValue === undefined ||
    state.concentrationBase === "" ||
    state.chemicalForm === ""
  ) {
    return { status: "hidden" };
  }

  const nutrient = nutrients.find((item) => item.id === state.nutrientId);
  if (nutrient === undefined) {
    return { status: "error", message: "Nutrient was not found." };
  }

  try {
    const composition = createFertilizerComposition(
      {
        fertilizerId: VALIDATION_FERTILIZER_ID,
        nutrientId: nutrient.id,
        nutrientSymbol: nutrient.symbol,
        declaredValue,
        concentrationBase: state.concentrationBase,
        chemicalForm: state.chemicalForm,
      },
      {
        createId: () => VALIDATION_NUTRIENT_ID,
      },
    );
    return {
      status: "ready",
      normalizedValue: composition.normalizedValue,
      normalizedBase: composition.normalizedBase,
    };
  } catch (error) {
    return {
      status: "error",
      message: mapUnknownErrorMessage(error),
    };
  }
}

function buildCompositionDeclarations(
  lines: readonly CompositionDraftLine[],
): CreateFertilizerWithCompositionsInput["compositions"] {
  return lines.map((line) => ({
    nutrientId: line.nutrientId,
    declaredValue: line.declaredValue,
    concentrationBase: line.concentrationBase,
    chemicalForm: line.chemicalForm,
  }));
}

function detailsToAqueousSolutionInput(
  details: FertilizerDetailsFormState,
): Pick<
  CreateFertilizerWithCompositionsInput,
  | "waterSolubilityGramsPerLiterAt20C"
  | "aqueousSolutionPhOnePercent"
  | "aqueousSolutionConductivityMicrosiemensPerCm"
> {
  const waterSolubility = parseOptionalWholeNumberInput(details.waterSolubilityGramsPerLiterAt20C);
  const aqueousPh = parseFiniteNumberInput(details.aqueousSolutionPhOnePercent);
  const conductivity = parseOptionalWholeNumberInput(
    details.aqueousSolutionConductivityMicrosiemensPerCm,
  );
  if (waterSolubility === null || conductivity === null) {
    throw new Error("Aqueous solution fields are invalid.");
  }
  return {
    ...(waterSolubility !== undefined
      ? { waterSolubilityGramsPerLiterAt20C: waterSolubility }
      : { waterSolubilityGramsPerLiterAt20C: null }),
    ...(aqueousPh !== undefined
      ? { aqueousSolutionPhOnePercent: aqueousPh }
      : { aqueousSolutionPhOnePercent: null }),
    ...(conductivity !== undefined
      ? { aqueousSolutionConductivityMicrosiemensPerCm: conductivity }
      : { aqueousSolutionConductivityMicrosiemensPerCm: null }),
  };
}

function detailsToPackageInput(details: FertilizerDetailsFormState): {
  readonly physicalState: FertilizerPhysicalState;
  readonly packageQuantityValue: number;
  readonly packageQuantityUnit: ReturnType<typeof packageQuantityUnitForPhysicalState>;
  readonly netWeightGrams: number;
} {
  const packageQuantityValue = parseFiniteNumberInput(details.packageQuantityValue);
  const netWeightGrams = parseFiniteNumberInput(details.netWeightGrams);
  if (packageQuantityValue === undefined || netWeightGrams === undefined) {
    throw new Error("Package quantity and net weight are required.");
  }
  return {
    physicalState: details.physicalState,
    packageQuantityValue,
    packageQuantityUnit: packageQuantityUnitForPhysicalState(details.physicalState),
    netWeightGrams,
  };
}

export function buildCreateFertilizerWithCompositionsInput(
  details: FertilizerDetailsFormState,
  rows: readonly NutrientCompositionFormRow[],
): CreateFertilizerWithCompositionsInput {
  const packageInput = detailsToPackageInput(details);
  const lines = compositionRowsToDraftLines(rows);

  return {
    name: details.name,
    description: details.description.trim().length === 0 ? null : details.description,
    physicalState: packageInput.physicalState,
    packageQuantityValue: packageInput.packageQuantityValue,
    packageQuantityUnit: packageInput.packageQuantityUnit,
    netWeightGrams: packageInput.netWeightGrams,
    ...detailsToAqueousSolutionInput(details),
    compositions: buildCompositionDeclarations(lines),
  };
}

export function buildUpdateFertilizerWithCompositionsInput(
  details: FertilizerDetailsFormState,
  rows: readonly NutrientCompositionFormRow[],
): UpdateFertilizerWithCompositionsInput {
  const packageInput = detailsToPackageInput(details);
  const lines = compositionRowsToDraftLines(rows);

  return {
    name: details.name,
    description: details.description.trim().length === 0 ? null : details.description,
    physicalState: packageInput.physicalState,
    packageQuantityValue: packageInput.packageQuantityValue,
    packageQuantityUnit: packageInput.packageQuantityUnit,
    netWeightGrams: packageInput.netWeightGrams,
    ...detailsToAqueousSolutionInput(details),
    compositions: lines.map((line) => ({
      ...(line.compositionId !== undefined ? { id: line.compositionId } : {}),
      nutrientId: line.nutrientId,
      declaredValue: line.declaredValue,
      concentrationBase: line.concentrationBase,
      chemicalForm: line.chemicalForm,
    })),
  };
}

export function resolveSubmitFieldErrors(error: unknown): {
  readonly formMessage?: string;
  readonly detailsErrors?: FertilizerDetailsFieldErrors;
  readonly compositionMessage?: string;
} {
  if (error instanceof ApplicationError) {
    if (error.code === FertilizerApplicationErrorCode.NAME_DUPLICATE) {
      return {
        detailsErrors: {
          name: mapApplicationErrorMessage(error),
        },
      };
    }
    if (
      error.code === FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT ||
      error.code === FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED ||
      error.code === FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND
    ) {
      return {
        compositionMessage: mapApplicationErrorMessage(error),
      };
    }
    return { formMessage: mapApplicationErrorMessage(error) };
  }

  if (error instanceof DomainError) {
    const detailsErrors: FertilizerDetailsFieldErrors = {};
    if (error.code in FERTILIZER_ERROR_FIELD_MAP) {
      const field = FERTILIZER_ERROR_FIELD_MAP[error.code as keyof typeof FERTILIZER_ERROR_FIELD_MAP];
      detailsErrors[field] = mapDomainErrorMessage(error.code);
      return { detailsErrors };
    }
    return { formMessage: mapDomainErrorMessage(error.code) };
  }

  return { formMessage: "Something went wrong. Please try again." };
}

const FERTILIZER_ERROR_FIELD_MAP = {
  [FertilizerErrorCode.NAME_REQUIRED]: "name",
  [FertilizerErrorCode.PHYSICAL_STATE_INVALID]: "physicalState",
  [FertilizerErrorCode.PACKAGE_QUANTITY_INVALID]: "packageQuantityValue",
  [FertilizerErrorCode.PACKAGE_QUANTITY_UNIT_INVALID]: "packageQuantityValue",
  [FertilizerErrorCode.PACKAGE_UNIT_STATE_MISMATCH]: "packageQuantityValue",
  [FertilizerErrorCode.NET_WEIGHT_INVALID]: "netWeightGrams",
  [FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH]: "netWeightGrams",
  [FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE]: "packageQuantityValue",
  [FertilizerErrorCode.WATER_SOLUBILITY_INVALID]: "waterSolubilityGramsPerLiterAt20C",
  [FertilizerErrorCode.WATER_SOLUBILITY_LIQUID_FORBIDDEN]: "waterSolubilityGramsPerLiterAt20C",
  [FertilizerErrorCode.AQUEOUS_SOLUTION_PH_INVALID]: "aqueousSolutionPhOnePercent",
  [FertilizerErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID]:
    "aqueousSolutionConductivityMicrosiemensPerCm",
} as const;

function assignFertilizerDetailsError(
  errors: FertilizerDetailsFieldErrors,
  error: unknown,
): void {
  if (!(error instanceof DomainError)) {
    errors.name = "Something went wrong. Please try again.";
    return;
  }

  if (error.code === FertilizerErrorCode.NAME_REQUIRED) {
    errors.name = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerErrorCode.PHYSICAL_STATE_INVALID) {
    errors.physicalState = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerErrorCode.PACKAGE_QUANTITY_INVALID) {
    errors.packageQuantityValue = mapDomainErrorMessage(error.code);
    return;
  }
  if (
    error.code === FertilizerErrorCode.PACKAGE_QUANTITY_UNIT_INVALID ||
    error.code === FertilizerErrorCode.PACKAGE_UNIT_STATE_MISMATCH ||
    error.code === FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE
  ) {
    errors.packageQuantityValue = mapDomainErrorMessage(error.code);
    return;
  }
  if (
    error.code === FertilizerErrorCode.NET_WEIGHT_INVALID ||
    error.code === FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH
  ) {
    errors.netWeightGrams = mapDomainErrorMessage(error.code);
    return;
  }
  if (
    error.code === FertilizerErrorCode.WATER_SOLUBILITY_INVALID ||
    error.code === FertilizerErrorCode.WATER_SOLUBILITY_LIQUID_FORBIDDEN
  ) {
    errors.waterSolubilityGramsPerLiterAt20C = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerErrorCode.AQUEOUS_SOLUTION_PH_INVALID) {
    errors.aqueousSolutionPhOnePercent = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID) {
    errors.aqueousSolutionConductivityMicrosiemensPerCm = mapDomainErrorMessage(error.code);
    return;
  }

  errors.name = mapDomainErrorMessage(error.code);
}

function assignCompositionEditorError(
  errors: CompositionEditorFieldErrors,
  error: unknown,
): void {
  if (!(error instanceof DomainError)) {
    errors.declaredValue = "The entered data is not valid.";
    return;
  }

  if (error.code === FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID) {
    errors.declaredValue = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerCompositionErrorCode.DECLARED_PERCENT_OUT_OF_RANGE) {
    errors.declaredValue = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID) {
    errors.concentrationBase = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID) {
    errors.chemicalForm = mapDomainErrorMessage(error.code);
    return;
  }
  if (error.code === FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE) {
    errors.chemicalForm = mapDomainErrorMessage(error.code);
    return;
  }

  errors.declaredValue = mapDomainErrorMessage(error.code);
}

function mapUnknownErrorMessage(error: unknown): string {
  if (error instanceof DomainError) {
    return mapDomainErrorMessage(error.code);
  }
  if (error instanceof ApplicationError) {
    return mapApplicationErrorMessage(error);
  }
  return "The entered data is not valid.";
}

function mapDomainErrorMessage(code: string): string {
  const messages: Record<string, string> = {
    [FertilizerErrorCode.NAME_REQUIRED]: "Fertilizer name is required.",
    [FertilizerErrorCode.PHYSICAL_STATE_INVALID]: "Select solid or liquid.",
    [FertilizerErrorCode.PACKAGE_QUANTITY_INVALID]:
      "Package quantity must be a finite number greater than zero.",
    [FertilizerErrorCode.PACKAGE_QUANTITY_UNIT_INVALID]: "Package unit must be g or mL.",
    [FertilizerErrorCode.PACKAGE_UNIT_STATE_MISMATCH]:
      "Package unit does not match the selected physical state.",
    [FertilizerErrorCode.NET_WEIGHT_INVALID]:
      "Net weight must be a finite number greater than zero (grams).",
    [FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH]:
      "For solids, net weight must match package content in grams.",
    [FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE]:
      "Enter package quantity and net weight.",
    [FertilizerErrorCode.WATER_SOLUBILITY_INVALID]:
      "Water solubility must be a whole number of grams per liter at 20 °C.",
    [FertilizerErrorCode.WATER_SOLUBILITY_LIQUID_FORBIDDEN]:
      "Water solubility applies to solid fertilizers only.",
    [FertilizerErrorCode.AQUEOUS_SOLUTION_PH_INVALID]:
      "pH must be a finite number between 0 and 14.",
    [FertilizerErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID]:
      "Electrical conductivity must be a whole number of microsiemens per centimeter.",
    [FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID]:
      "Declared value must be a finite number greater than or equal to zero.",
    [FertilizerCompositionErrorCode.DECLARED_PERCENT_OUT_OF_RANGE]:
      "Percent values must be between 0 and 100.",
    [FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID]:
      "Select a valid concentration base.",
    [FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID]: "Select a valid chemical form.",
    [FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE]:
      "The selected chemical form is not compatible with this nutrient.",
  };
  return messages[code] ?? "The entered data is not valid.";
}

function mapApplicationErrorMessage(error: ApplicationError): string {
  const messages: Record<string, string> = {
    [FertilizerApplicationErrorCode.NAME_DUPLICATE]:
      "A fertilizer with the same name already exists.",
    [FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT]:
      "This fertilizer already has a composition declaration for this nutrient.",
    [FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED]:
      "Archived nutrients cannot be used in new composition declarations.",
    [FertilizerCompositionApplicationErrorCode.NUTRIENT_NOT_FOUND]: "Nutrient was not found.",
    [FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT]:
      "Could not save the composition declaration. Please try again.",
    [FertilizerApplicationErrorCode.PERSIST_CONFLICT]:
      "Could not save the fertilizer. Please try again.",
  };
  return messages[error.code] ?? "Something went wrong. Please try again.";
}

export function isConcentrationBaseChoice(value: string): value is ConcentrationBase {
  return value === FERTILIZER_NUTRIENT_DECLARATION_BASE;
}

export const FERTILIZER_PHYSICAL_STATE_CHOICES = FERTILIZER_PHYSICAL_STATES;