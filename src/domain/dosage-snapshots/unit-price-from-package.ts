import type { QuantityUnit } from "../dosage-units/quantity-unit";
import {
  resolveDerivedDensityGramsPerLiter,
  type FertilizerPackagePhysicsInput,
} from "../fertilizers/derived-density-grams-per-liter";
import type { PriceCapturePresent, PackageContentUnit } from "./price-capture";

function toGrams(amount: number, unit: PackageContentUnit): number | undefined {
  if (unit === "G") {
    return amount;
  }
  if (unit === "KG") {
    return amount * 1000;
  }
  return undefined;
}

function toMilliliters(amount: number, unit: PackageContentUnit): number | undefined {
  if (unit === "ML") {
    return amount;
  }
  if (unit === "L") {
    return amount * 1000;
  }
  return undefined;
}

function convertPackageContentToQuantityUnit(
  packageContent: number,
  packageContentUnit: PackageContentUnit,
  quantityUnit: QuantityUnit,
  packagePhysics?: FertilizerPackagePhysicsInput,
): number | undefined {
  if (quantityUnit === "G") {
    const grams = toGrams(packageContent, packageContentUnit);
    if (grams !== undefined && grams > 0) {
      return grams;
    }
    const milliliters = toMilliliters(packageContent, packageContentUnit);
    const gramsPerMilliliter = gramsPerMilliliterFromPhysics(packagePhysics);
    if (milliliters === undefined || gramsPerMilliliter === undefined) {
      return undefined;
    }
    const convertedGrams = milliliters * gramsPerMilliliter;
    return convertedGrams > 0 ? convertedGrams : undefined;
  }

  const milliliters = toMilliliters(packageContent, packageContentUnit);
  if (milliliters !== undefined && milliliters > 0) {
    return milliliters;
  }
  const grams = toGrams(packageContent, packageContentUnit);
  const gramsPerMilliliter = gramsPerMilliliterFromPhysics(packagePhysics);
  if (grams === undefined || gramsPerMilliliter === undefined) {
    return undefined;
  }
  const convertedMilliliters = grams / gramsPerMilliliter;
  return convertedMilliliters > 0 ? convertedMilliliters : undefined;
}

function gramsPerMilliliterFromPhysics(
  packagePhysics: FertilizerPackagePhysicsInput | undefined,
): number | undefined {
  if (packagePhysics === undefined) {
    return undefined;
  }
  const densityGramsPerLiter = resolveDerivedDensityGramsPerLiter(packagePhysics);
  if (densityGramsPerLiter === undefined || densityGramsPerLiter <= 0) {
    return undefined;
  }
  return densityGramsPerLiter / 1000;
}

export function deriveUnitPriceAmount(
  quantityUnit: QuantityUnit,
  price: PriceCapturePresent,
  packagePhysics?: FertilizerPackagePhysicsInput,
): number | undefined {
  const contentInUnit = convertPackageContentToQuantityUnit(
    price.packageContent,
    price.packageContentUnit,
    quantityUnit,
    packagePhysics,
  );
  if (contentInUnit === undefined) {
    return undefined;
  }
  return price.monetaryAmount / contentInUnit;
}