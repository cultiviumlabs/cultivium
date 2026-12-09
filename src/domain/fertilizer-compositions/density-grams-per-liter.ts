import {
  resolveDerivedDensityGramsPerLiter,
  type FertilizerPackagePhysicsInput,
} from "../fertilizers/derived-density-grams-per-liter";

export type FertilizerDensityInput = FertilizerPackagePhysicsInput;

export function resolveDensityGramsPerLiter(
  input?: FertilizerDensityInput,
): number | undefined {
  if (input === undefined) {
    return undefined;
  }
  return resolveDerivedDensityGramsPerLiter(input);
}