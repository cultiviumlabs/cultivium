import { DomainError } from "../shared/domain-error";
import { isUuidV4, generateUuidV4 } from "../shared/uuid";
import {
  isFertilizerPackageQuantityUnit,
  packageQuantityUnitForPhysicalState,
  type FertilizerPackageQuantityUnit,
} from "./fertilizer-package-quantity-unit";
import {
  isFertilizerPhysicalPropertiesStatus,
  type FertilizerPhysicalPropertiesStatus,
} from "./fertilizer-physical-properties-status";
import {
  isFertilizerPhysicalState,
  type FertilizerPhysicalState,
} from "./fertilizer-physical-state";
import {
  assertValidFertilizerAqueousSolutionProperties,
  FertilizerAqueousSolutionErrorCode,
  resolveFertilizerAqueousSolutionProperties,
  type FertilizerAqueousSolutionProperties,
  type FertilizerAqueousSolutionPropertyInput,
} from "./fertilizer-aqueous-solution-properties";

export {
  FertilizerAqueousSolutionErrorCode,
  type FertilizerAqueousSolutionProperties,
  type FertilizerAqueousSolutionPropertyInput,
} from "./fertilizer-aqueous-solution-properties";

export const FertilizerErrorCode = {
  NAME_REQUIRED: "FERTILIZER_NAME_REQUIRED",
  PHYSICAL_STATE_INVALID: "FERTILIZER_PHYSICAL_STATE_INVALID",
  PACKAGE_QUANTITY_INVALID: "FERTILIZER_PACKAGE_QUANTITY_INVALID",
  PACKAGE_QUANTITY_UNIT_INVALID: "FERTILIZER_PACKAGE_QUANTITY_UNIT_INVALID",
  PACKAGE_UNIT_STATE_MISMATCH: "FERTILIZER_PACKAGE_UNIT_STATE_MISMATCH",
  NET_WEIGHT_INVALID: "FERTILIZER_NET_WEIGHT_INVALID",
  NET_WEIGHT_SOLID_MISMATCH: "FERTILIZER_NET_WEIGHT_SOLID_MISMATCH",
  PHYSICAL_PROPERTIES_INCOMPLETE: "FERTILIZER_PHYSICAL_PROPERTIES_INCOMPLETE",
  PHYSICAL_PROPERTIES_STATUS_INVALID: "FERTILIZER_PHYSICAL_PROPERTIES_STATUS_INVALID",
  ID_INVALID: "FERTILIZER_ID_INVALID",
  ID_IMMUTABLE: "FERTILIZER_ID_IMMUTABLE",
  CREATED_AT_IMMUTABLE: "FERTILIZER_CREATED_AT_IMMUTABLE",
  ...FertilizerAqueousSolutionErrorCode,
} as const;

export type Fertilizer = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly physicalState: FertilizerPhysicalState;
  readonly physicalPropertiesStatus: FertilizerPhysicalPropertiesStatus;
  readonly packageQuantityValue?: number;
  readonly packageQuantityUnit?: FertilizerPackageQuantityUnit;
  readonly netWeightGrams?: number;
  readonly waterSolubilityGramsPerLiterAt20C?: number;
  readonly aqueousSolutionPhOnePercent?: number;
  readonly aqueousSolutionConductivityMicrosiemensPerCm?: number;
  readonly isArchived: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CreateFertilizerInput = FertilizerAqueousSolutionPropertyInput & {
  name: string;
  description?: string | null;
  physicalState?: FertilizerPhysicalState | string;
  packageQuantityValue: number;
  packageQuantityUnit?: FertilizerPackageQuantityUnit | string;
  netWeightGrams: number;
};

export type UpdateFertilizerInput = FertilizerAqueousSolutionPropertyInput & {
  name?: string;
  description?: string | null;
  physicalState?: FertilizerPhysicalState | string;
  packageQuantityValue?: number;
  packageQuantityUnit?: FertilizerPackageQuantityUnit | string;
  netWeightGrams?: number;
  isArchived?: boolean;
};

/** Rehydrate migrated or imported rows that still need catalog completion. */
export type RehydrateFertilizerInput = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly physicalState: FertilizerPhysicalState;
  readonly physicalPropertiesStatus: FertilizerPhysicalPropertiesStatus;
  readonly packageQuantityValue?: number;
  readonly packageQuantityUnit?: FertilizerPackageQuantityUnit;
  readonly netWeightGrams?: number;
  readonly waterSolubilityGramsPerLiterAt20C?: number;
  readonly aqueousSolutionPhOnePercent?: number;
  readonly aqueousSolutionConductivityMicrosiemensPerCm?: number;
  readonly isArchived: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type FertilizerClock = {
  now: () => Date;
};

export type FertilizerIdentity = {
  createId: () => string;
};

export type FertilizerDependencies = FertilizerClock & FertilizerIdentity;

const defaultDependencies: FertilizerDependencies = {
  now: () => new Date(),
  createId: generateUuidV4,
};

export function resolveFertilizerDependencies(
  overrides: Partial<FertilizerDependencies> = {},
): FertilizerDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function normalizeFertilizerNameForComparison(name: string): string {
  return name.trim().toLocaleLowerCase("pt-BR");
}

export function fertilizerNamesMatch(left: string, right: string): boolean {
  return (
    normalizeFertilizerNameForComparison(left) === normalizeFertilizerNameForComparison(right)
  );
}

export function isFertilizerPackagePhysicsComplete(fertilizer: Fertilizer): boolean {
  return fertilizer.physicalPropertiesStatus === "COMPLETE";
}

export function assertValidFertilizerRecord(fertilizer: Fertilizer): void {
  if (!isUuidV4(fertilizer.id)) {
    throw new DomainError(
      FertilizerErrorCode.ID_INVALID,
      "The fertilizer identifier must be a version 4 UUID.",
    );
  }
  if (fertilizer.name.length === 0 || fertilizer.name.trim().length === 0) {
    throw new DomainError(
      FertilizerErrorCode.NAME_REQUIRED,
      "Fertilizer name is required.",
    );
  }
  if (!isFertilizerPhysicalState(fertilizer.physicalState)) {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_STATE_INVALID,
      "Fertilizer physical state must be solid or liquid.",
    );
  }
  if (!isFertilizerPhysicalPropertiesStatus(fertilizer.physicalPropertiesStatus)) {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_PROPERTIES_STATUS_INVALID,
      "Fertilizer physical properties status is invalid.",
    );
  }

  if (fertilizer.physicalPropertiesStatus === "NEEDS_REGISTRATION") {
    assertValidFertilizerAqueousSolutionProperties(fertilizer.physicalState, fertilizer);
    return;
  }

  assertCompletePackagePhysics(
    fertilizer.physicalState,
    fertilizer.packageQuantityValue,
    fertilizer.packageQuantityUnit,
    fertilizer.netWeightGrams,
  );

  assertValidFertilizerAqueousSolutionProperties(fertilizer.physicalState, fertilizer);
}

export function createFertilizer(
  input: CreateFertilizerInput,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  const env = resolveFertilizerDependencies(dependencies);
  const name = persistFertilizerName(input.name);
  if (name.length === 0) {
    throw new DomainError(
      FertilizerErrorCode.NAME_REQUIRED,
      "Fertilizer name is required.",
    );
  }

  const description = persistDescription(input.description);
  const physicalState = persistPhysicalState(input.physicalState ?? "SOLID");
  const packageFields = resolveCompletePackageFields(physicalState, input);
  const aqueousSolutionFields = resolveFertilizerAqueousSolutionProperties(physicalState, input);

  const id = env.createId();
  if (!isUuidV4(id)) {
    throw new DomainError(
      FertilizerErrorCode.ID_INVALID,
      "The fertilizer identifier must be a version 4 UUID.",
    );
  }

  const timestamp = env.now().toISOString();
  const fertilizer: Fertilizer = {
    id,
    name,
    physicalState,
    physicalPropertiesStatus: "COMPLETE",
    ...packageFields,
    ...aqueousSolutionFields,
    ...(description !== undefined ? { description } : {}),
    isArchived: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  assertValidFertilizerRecord(fertilizer);
  return fertilizer;
}

export function rehydrateFertilizer(input: RehydrateFertilizerInput): Fertilizer {
  const fertilizer: Fertilizer = { ...input };
  assertValidFertilizerRecord(fertilizer);
  return fertilizer;
}

export function updateFertilizer(
  current: Fertilizer,
  patch: UpdateFertilizerInput,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  assertValidFertilizerRecord(current);
  refuseImmutablePatch(patch);

  if (current.physicalPropertiesStatus === "NEEDS_REGISTRATION") {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
      "Complete package quantity and net weight before updating this fertilizer.",
    );
  }

  const name = patch.name === undefined ? current.name : persistFertilizerName(patch.name);
  if (name.length === 0) {
    throw new DomainError(
      FertilizerErrorCode.NAME_REQUIRED,
      "Fertilizer name is required.",
    );
  }

  const description =
    patch.description === undefined
      ? current.description
      : persistDescription(patch.description);

  const physicalState =
    patch.physicalState === undefined
      ? current.physicalState
      : persistPhysicalState(patch.physicalState);

  const packagePatch = resolvePackagePatch(patch, current, physicalState);
  const aqueousPatch = resolveAqueousSolutionPatch(patch, current, physicalState);
  const isArchived = patch.isArchived === undefined ? current.isArchived : patch.isArchived;

  const next: Fertilizer = {
    id: current.id,
    name,
    physicalState,
    physicalPropertiesStatus: "COMPLETE",
    ...packagePatch,
    ...aqueousPatch,
    ...(description !== undefined ? { description } : {}),
    isArchived,
    createdAt: current.createdAt,
    updatedAt: current.updatedAt,
  };

  if (!hasEffectiveChange(current, next)) {
    return current;
  }

  const env = resolveFertilizerDependencies(dependencies);
  const updated: Fertilizer = {
    ...next,
    updatedAt: env.now().toISOString(),
  };
  assertValidFertilizerRecord(updated);
  return updated;
}

/** Complete a fertilizer that was loaded as NEEDS_REGISTRATION after migration. */
export function completeFertilizerRegistration(
  current: Fertilizer,
  input: CreateFertilizerInput,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  if (current.physicalPropertiesStatus !== "NEEDS_REGISTRATION") {
    return updateFertilizer(
      current,
      {
        name: input.name,
        description: input.description,
        physicalState: input.physicalState,
        packageQuantityValue: input.packageQuantityValue,
        packageQuantityUnit: input.packageQuantityUnit,
        netWeightGrams: input.netWeightGrams,
        waterSolubilityGramsPerLiterAt20C: input.waterSolubilityGramsPerLiterAt20C,
        aqueousSolutionPhOnePercent: input.aqueousSolutionPhOnePercent,
        aqueousSolutionConductivityMicrosiemensPerCm:
          input.aqueousSolutionConductivityMicrosiemensPerCm,
      },
      dependencies,
    );
  }

  const name = input.name === undefined ? current.name : persistFertilizerName(input.name);
  const physicalState = persistPhysicalState(input.physicalState ?? current.physicalState);
  const packageFields = resolveCompletePackageFields(physicalState, input);
  const description =
    input.description === undefined || input.description === null
      ? current.description
      : persistDescription(input.description);

  const env = resolveFertilizerDependencies(dependencies);
  const completed: Fertilizer = {
    ...current,
    name,
    physicalState,
    physicalPropertiesStatus: "COMPLETE",
    ...packageFields,
    ...resolveFertilizerAqueousSolutionProperties(physicalState, input),
    ...(description !== undefined ? { description } : {}),
    updatedAt: env.now().toISOString(),
  };
  assertValidFertilizerRecord(completed);
  return completed;
}

export function archiveFertilizer(
  current: Fertilizer,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  return updateFertilizer(current, { isArchived: true }, dependencies);
}

export function unarchiveFertilizer(
  current: Fertilizer,
  dependencies: Partial<FertilizerDependencies> = {},
): Fertilizer {
  return updateFertilizer(current, { isArchived: false }, dependencies);
}

function persistFertilizerName(raw: string): string {
  return raw.trim();
}

function persistDescription(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const normalized = raw.trim();
  return normalized.length === 0 ? undefined : normalized;
}

function resolveCompletePackageFields(
  physicalState: FertilizerPhysicalState,
  input: {
    packageQuantityValue: number;
    packageQuantityUnit?: FertilizerPackageQuantityUnit | string;
    netWeightGrams: number;
  },
): Pick<Fertilizer, "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams"> {
  assertFinitePositive(input.packageQuantityValue, FertilizerErrorCode.PACKAGE_QUANTITY_INVALID);
  assertFinitePositive(input.netWeightGrams, FertilizerErrorCode.NET_WEIGHT_INVALID);

  const expectedUnit = packageQuantityUnitForPhysicalState(physicalState);
  const unit = resolvePackageQuantityUnit(input.packageQuantityUnit, expectedUnit);

  const packageQuantityValue = input.packageQuantityValue;
  let netWeightGrams = input.netWeightGrams;

  if (physicalState === "SOLID") {
    if (netWeightGrams !== packageQuantityValue) {
      throw new DomainError(
        FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH,
        "Solid fertilizers must have net weight equal to package content in grams.",
      );
    }
    netWeightGrams = packageQuantityValue;
  }

  return {
    packageQuantityValue,
    packageQuantityUnit: unit,
    netWeightGrams,
  };
}

function resolvePackagePatch(
  patch: UpdateFertilizerInput,
  current: Fertilizer,
  physicalState: FertilizerPhysicalState,
): Pick<Fertilizer, "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams"> {
  const packageQuantityValue =
    patch.packageQuantityValue ?? current.packageQuantityValue;
  const netWeightGrams = patch.netWeightGrams ?? current.netWeightGrams;
  const expectedUnit = packageQuantityUnitForPhysicalState(physicalState);
  const packageQuantityUnit =
    patch.packageQuantityUnit !== undefined
      ? resolvePackageQuantityUnit(patch.packageQuantityUnit, expectedUnit)
      : physicalState !== current.physicalState
        ? expectedUnit
        : (current.packageQuantityUnit ?? expectedUnit);

  if (packageQuantityValue === undefined || netWeightGrams === undefined) {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
      "Package quantity and net weight are required.",
    );
  }

  return resolveCompletePackageFields(physicalState, {
    packageQuantityValue,
    packageQuantityUnit,
    netWeightGrams,
  });
}

function assertCompletePackagePhysics(
  physicalState: FertilizerPhysicalState,
  packageQuantityValue: number | undefined,
  packageQuantityUnit: FertilizerPackageQuantityUnit | undefined,
  netWeightGrams: number | undefined,
): void {
  if (
    packageQuantityValue === undefined ||
    packageQuantityUnit === undefined ||
    netWeightGrams === undefined
  ) {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
      "Package quantity and net weight are required.",
    );
  }

  assertFinitePositive(packageQuantityValue, FertilizerErrorCode.PACKAGE_QUANTITY_INVALID);
  assertFinitePositive(netWeightGrams, FertilizerErrorCode.NET_WEIGHT_INVALID);

  const expectedUnit = packageQuantityUnitForPhysicalState(physicalState);
  if (packageQuantityUnit !== expectedUnit) {
    throw new DomainError(
      FertilizerErrorCode.PACKAGE_UNIT_STATE_MISMATCH,
      "Package unit does not match physical state.",
    );
  }

  if (physicalState === "SOLID" && netWeightGrams !== packageQuantityValue) {
    throw new DomainError(
      FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH,
      "Solid fertilizers must have net weight equal to package content in grams.",
    );
  }
}

function resolvePackageQuantityUnit(
  raw: FertilizerPackageQuantityUnit | string | undefined,
  expected: FertilizerPackageQuantityUnit,
): FertilizerPackageQuantityUnit {
  const unit = raw === undefined || raw === "" ? expected : raw;
  if (typeof unit !== "string" || !isFertilizerPackageQuantityUnit(unit)) {
    throw new DomainError(
      FertilizerErrorCode.PACKAGE_QUANTITY_UNIT_INVALID,
      "Package quantity unit must be g or mL.",
    );
  }
  if (unit !== expected) {
    throw new DomainError(
      FertilizerErrorCode.PACKAGE_UNIT_STATE_MISMATCH,
      "Package unit does not match physical state.",
    );
  }
  return unit;
}

function assertFinitePositive(value: number, code: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new DomainError(code, "Value must be a finite number greater than zero.");
  }
}

function refuseImmutablePatch(patch: UpdateFertilizerInput): void {
  const record = patch as Record<string, unknown>;
  if ("id" in record) {
    throw new DomainError(
      FertilizerErrorCode.ID_IMMUTABLE,
      "The fertilizer identifier cannot be changed after creation.",
    );
  }
  if ("createdAt" in record) {
    throw new DomainError(
      FertilizerErrorCode.CREATED_AT_IMMUTABLE,
      "The creation date cannot be changed.",
    );
  }
}

function hasEffectiveChange(current: Fertilizer, next: Fertilizer): boolean {
  return (
    current.name !== next.name ||
    current.description !== next.description ||
    current.physicalState !== next.physicalState ||
    current.physicalPropertiesStatus !== next.physicalPropertiesStatus ||
    current.packageQuantityValue !== next.packageQuantityValue ||
    current.packageQuantityUnit !== next.packageQuantityUnit ||
    current.netWeightGrams !== next.netWeightGrams ||
    current.waterSolubilityGramsPerLiterAt20C !== next.waterSolubilityGramsPerLiterAt20C ||
    current.aqueousSolutionPhOnePercent !== next.aqueousSolutionPhOnePercent ||
    current.aqueousSolutionConductivityMicrosiemensPerCm !==
      next.aqueousSolutionConductivityMicrosiemensPerCm ||
    current.isArchived !== next.isArchived
  );
}

function resolveAqueousSolutionPatch(
  patch: UpdateFertilizerInput,
  current: Fertilizer,
  physicalState: FertilizerPhysicalState,
): FertilizerAqueousSolutionProperties {
  const merged: FertilizerAqueousSolutionPropertyInput = {
    waterSolubilityGramsPerLiterAt20C:
      patch.waterSolubilityGramsPerLiterAt20C !== undefined
        ? patch.waterSolubilityGramsPerLiterAt20C
        : current.waterSolubilityGramsPerLiterAt20C,
    aqueousSolutionPhOnePercent:
      patch.aqueousSolutionPhOnePercent !== undefined
        ? patch.aqueousSolutionPhOnePercent
        : current.aqueousSolutionPhOnePercent,
    aqueousSolutionConductivityMicrosiemensPerCm:
      patch.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
        ? patch.aqueousSolutionConductivityMicrosiemensPerCm
        : current.aqueousSolutionConductivityMicrosiemensPerCm,
  };
  return resolveFertilizerAqueousSolutionProperties(physicalState, merged);
}

function persistPhysicalState(raw: FertilizerPhysicalState | string): FertilizerPhysicalState {
  if (typeof raw !== "string" || !isFertilizerPhysicalState(raw)) {
    throw new DomainError(
      FertilizerErrorCode.PHYSICAL_STATE_INVALID,
      "Fertilizer physical state must be solid or liquid.",
    );
  }
  return raw;
}