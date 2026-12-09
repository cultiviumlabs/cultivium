import type { FertilizerPhysicalState } from "./fertilizer-physical-state";
import type { FertilizerPackageQuantityUnit } from "./fertilizer-package-quantity-unit";
import type { FertilizerPhysicalPropertiesStatus } from "./fertilizer-physical-properties-status";

export type FertilizerPackagePhysicsInput = {
  readonly physicalState: FertilizerPhysicalState;
  readonly physicalPropertiesStatus?: FertilizerPhysicalPropertiesStatus;
  readonly packageQuantityValue?: number;
  readonly packageQuantityUnit?: FertilizerPackageQuantityUnit;
  readonly netWeightGrams?: number;
};

/**
 * Liquid product density in g/L from net weight and package volume (mL).
 * Returns undefined for solids, incomplete registration, or invalid inputs.
 */
export function resolveDerivedDensityGramsPerLiter(
  input: FertilizerPackagePhysicsInput,
): number | undefined {
  if (input.physicalState !== "LIQUID") {
    return undefined;
  }
  if (input.physicalPropertiesStatus === "NEEDS_REGISTRATION") {
    return undefined;
  }
  const { packageQuantityValue, packageQuantityUnit, netWeightGrams } = input;
  if (
    packageQuantityValue === undefined ||
    packageQuantityUnit === undefined ||
    netWeightGrams === undefined
  ) {
    return undefined;
  }
  if (packageQuantityUnit !== "ML") {
    return undefined;
  }
  if (
    !Number.isFinite(packageQuantityValue) ||
    packageQuantityValue <= 0 ||
    !Number.isFinite(netWeightGrams) ||
    netWeightGrams <= 0
  ) {
    return undefined;
  }
  return (netWeightGrams / packageQuantityValue) * 1000;
}