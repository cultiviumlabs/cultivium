import { isFertilizerPackagePhysicsComplete, type Fertilizer } from "./fertilizer";

export const FertilizerNewDosageIneligibility = {
  ARCHIVED: "ARCHIVED",
  COMPOSITION_REQUIRED: "COMPOSITION_REQUIRED",
  PACKAGE_PHYSICS_INCOMPLETE: "PACKAGE_PHYSICS_INCOMPLETE",
} as const;

export type FertilizerNewDosageIneligibility =
  (typeof FertilizerNewDosageIneligibility)[keyof typeof FertilizerNewDosageIneligibility];

export function getFertilizerNewDosageIneligibility(
  fertilizer: Fertilizer,
  compositionCount: number,
): FertilizerNewDosageIneligibility | undefined {
  if (fertilizer.isArchived) {
    return FertilizerNewDosageIneligibility.ARCHIVED;
  }
  if (compositionCount < 1) {
    return FertilizerNewDosageIneligibility.COMPOSITION_REQUIRED;
  }
  if (!isFertilizerPackagePhysicsComplete(fertilizer)) {
    return FertilizerNewDosageIneligibility.PACKAGE_PHYSICS_INCOMPLETE;
  }
  return undefined;
}