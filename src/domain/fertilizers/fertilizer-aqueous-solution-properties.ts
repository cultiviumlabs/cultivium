import { DomainError } from "../shared/domain-error";
import type { FertilizerPhysicalState } from "./fertilizer-physical-state";

export const FertilizerAqueousSolutionErrorCode = {
  WATER_SOLUBILITY_INVALID: "FERTILIZER_WATER_SOLUBILITY_INVALID",
  WATER_SOLUBILITY_LIQUID_FORBIDDEN: "FERTILIZER_WATER_SOLUBILITY_LIQUID_FORBIDDEN",
  AQUEOUS_SOLUTION_PH_INVALID: "FERTILIZER_AQUEOUS_SOLUTION_PH_INVALID",
  AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID: "FERTILIZER_AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID",
} as const;

export type FertilizerAqueousSolutionProperties = {
  readonly waterSolubilityGramsPerLiterAt20C?: number;
  readonly aqueousSolutionPhOnePercent?: number;
  readonly aqueousSolutionConductivityMicrosiemensPerCm?: number;
};

export type FertilizerAqueousSolutionPropertyInput = {
  readonly waterSolubilityGramsPerLiterAt20C?: number | null;
  readonly aqueousSolutionPhOnePercent?: number | null;
  readonly aqueousSolutionConductivityMicrosiemensPerCm?: number | null;
};

export function assertNonNegativeInteger(
  value: number,
  errorCode: string,
  message: string,
): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new DomainError(errorCode, message);
  }
}

export function assertAqueousSolutionPh(value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 14) {
    throw new DomainError(
      FertilizerAqueousSolutionErrorCode.AQUEOUS_SOLUTION_PH_INVALID,
      "pH must be a finite number between 0 and 14.",
    );
  }
}

export function resolveFertilizerAqueousSolutionProperties(
  physicalState: FertilizerPhysicalState,
  input: FertilizerAqueousSolutionPropertyInput,
): FertilizerAqueousSolutionProperties {
  const solubility = resolveOptionalNonNegativeInteger(
    input.waterSolubilityGramsPerLiterAt20C,
    FertilizerAqueousSolutionErrorCode.WATER_SOLUBILITY_INVALID,
    "Water solubility must be a whole number of grams per liter at 20 °C.",
  );
  const conductivity = resolveOptionalNonNegativeInteger(
    input.aqueousSolutionConductivityMicrosiemensPerCm,
    FertilizerAqueousSolutionErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID,
    "Electrical conductivity must be a whole number of microsiemens per centimeter.",
  );
  const ph = resolveOptionalPh(input.aqueousSolutionPhOnePercent);

  if (physicalState === "LIQUID" && solubility !== undefined) {
    throw new DomainError(
      FertilizerAqueousSolutionErrorCode.WATER_SOLUBILITY_LIQUID_FORBIDDEN,
      "Water solubility applies to solid fertilizers only.",
    );
  }

  return {
    ...(solubility !== undefined ? { waterSolubilityGramsPerLiterAt20C: solubility } : {}),
    ...(ph !== undefined ? { aqueousSolutionPhOnePercent: ph } : {}),
    ...(conductivity !== undefined
      ? { aqueousSolutionConductivityMicrosiemensPerCm: conductivity }
      : {}),
  };
}

export function assertValidFertilizerAqueousSolutionProperties(
  physicalState: FertilizerPhysicalState,
  properties: FertilizerAqueousSolutionProperties,
): void {
  resolveFertilizerAqueousSolutionProperties(physicalState, properties);
}

function resolveOptionalNonNegativeInteger(
  value: number | null | undefined,
  errorCode: string,
  message: string,
): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  assertNonNegativeInteger(value, errorCode, message);
  return value;
}

function resolveOptionalPh(value: number | null | undefined): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  assertAqueousSolutionPh(value);
  return value;
}