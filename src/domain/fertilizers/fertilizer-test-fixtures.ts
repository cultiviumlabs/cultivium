import {
  createFertilizer,
  type CreateFertilizerInput,
  type Fertilizer,
  type FertilizerDependencies,
} from "./fertilizer";
import type { FertilizerPhysicalState } from "./fertilizer-physical-state";

/** 1 kg solid package — default for tests that only need a registered fertilizer. */
export const DEFAULT_SOLID_PACKAGE = {
  packageQuantityValue: 1000,
  netWeightGrams: 1000,
} as const;

/** 1 L liquid at 1.12 g/mL (1120 g/L). */
export const DEFAULT_LIQUID_PACKAGE = {
  physicalState: "LIQUID" as const,
  packageQuantityValue: 1000,
  packageQuantityUnit: "ML" as const,
  netWeightGrams: 1120,
} as const;

export function defaultPackageForState(
  physicalState: FertilizerPhysicalState | string | undefined,
): Pick<CreateFertilizerInput, "physicalState" | "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams"> {
  if (physicalState === "LIQUID") {
    return { ...DEFAULT_LIQUID_PACKAGE };
  }
  return { physicalState: "SOLID", ...DEFAULT_SOLID_PACKAGE };
}

/** Creates a COMPLETE fertilizer with sensible default package physics when omitted. */
export function createTestFertilizer(
  input: { name: string } & Partial<CreateFertilizerInput>,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  const physicalState = input.physicalState ?? "SOLID";
  const packageDefaults = defaultPackageForState(
    physicalState === "LIQUID" || physicalState === "SOLID" ? physicalState : "SOLID",
  );
  return createFertilizer(
    {
      ...packageDefaults,
      ...input,
      physicalState: input.physicalState ?? packageDefaults.physicalState ?? "SOLID",
    },
    dependencies,
  );
}