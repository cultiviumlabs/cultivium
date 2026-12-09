import type { ConcentrationBase } from "./concentration-base";
import { isMassMassBase, isMassVolumeBase } from "./concentration-base";
import {
  type FertilizerDensityInput,
  resolveDensityGramsPerLiter,
} from "./density-grams-per-liter";

export type ConcentrationConversionStatus = "available" | "unavailable";

export type ConcentrationConversionResult =
  | {
      readonly status: "available";
      readonly value: number;
      readonly base: ConcentrationBase;
    }
  | {
      readonly status: "unavailable";
    };

export function convertConcentrationValue(
  value: number,
  fromBase: ConcentrationBase,
  toBase: ConcentrationBase,
  density?: FertilizerDensityInput,
): ConcentrationConversionResult {
  if (fromBase === toBase) {
    return { status: "available", value, base: toBase };
  }

  const densityGramsPerLiter = resolveDensityGramsPerLiter(density);

  if (isMassVolumeBase(fromBase) && isMassVolumeBase(toBase)) {
    const gramsPerLiter = massVolumeBaseToGramsPerLiter(value, fromBase);
    return {
      status: "available",
      value: gramsPerLiterToMassVolumeBase(gramsPerLiter, toBase),
      base: toBase,
    };
  }

  if (isMassMassBase(fromBase) && isMassMassBase(toBase)) {
    return { status: "available", value, base: toBase };
  }

  if (densityGramsPerLiter === undefined) {
    return { status: "unavailable" };
  }

  const gramsPerLiter = baseToGramsPerLiter(value, fromBase, densityGramsPerLiter);
  if (gramsPerLiter === undefined) {
    return { status: "unavailable" };
  }

  const converted = gramsPerLiterToBase(gramsPerLiter, toBase, densityGramsPerLiter);
  if (converted === undefined) {
    return { status: "unavailable" };
  }

  return { status: "available", value: converted, base: toBase };
}

export function concentrationValuesAreEquivalent(
  leftValue: number,
  leftBase: ConcentrationBase,
  rightValue: number,
  rightBase: ConcentrationBase,
  density?: FertilizerDensityInput,
): boolean {
  if (leftBase === rightBase) {
    return leftValue === rightValue;
  }

  const converted = convertConcentrationValue(leftValue, leftBase, rightBase, density);
  if (converted.status === "unavailable") {
    return false;
  }

  return converted.value === rightValue;
}

/** % m/v na escala 0–100: gramas do constituinte por 100 mL de solução. */
function massVolumeBaseToGramsPerLiter(value: number, base: ConcentrationBase): number {
  switch (base) {
    case "G_PER_L":
      return value;
    case "MG_PER_L":
      return value / 1000;
    case "PERCENT_MASS_VOLUME":
      return value * 10;
    default:
      throw new Error(`Base massa/volume inesperada: ${base}`);
  }
}

function gramsPerLiterToMassVolumeBase(gramsPerLiter: number, base: ConcentrationBase): number {
  switch (base) {
    case "G_PER_L":
      return gramsPerLiter;
    case "MG_PER_L":
      return gramsPerLiter * 1000;
    case "PERCENT_MASS_VOLUME":
      return gramsPerLiter / 10;
    default:
      throw new Error(`Base massa/volume inesperada: ${base}`);
  }
}

function baseToGramsPerLiter(
  value: number,
  base: ConcentrationBase,
  densityGramsPerLiter: number,
): number | undefined {
  if (isMassVolumeBase(base)) {
    return massVolumeBaseToGramsPerLiter(value, base);
  }
  if (base === "PERCENT_MASS_MASS") {
    return (value / 100) * densityGramsPerLiter;
  }
  return undefined;
}

function gramsPerLiterToBase(
  gramsPerLiter: number,
  base: ConcentrationBase,
  densityGramsPerLiter: number,
): number | undefined {
  if (isMassVolumeBase(base)) {
    return gramsPerLiterToMassVolumeBase(gramsPerLiter, base);
  }
  if (base === "PERCENT_MASS_MASS") {
    return (gramsPerLiter / densityGramsPerLiter) * 100;
  }
  return undefined;
}