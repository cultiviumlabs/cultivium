import {
  normalizeFertilizerNameForComparison,
  rehydrateFertilizer,
  type Fertilizer,
} from "../../../domain/fertilizers/fertilizer";
import {
  isFertilizerPhysicalState,
  type FertilizerPhysicalState,
} from "../../../domain/fertilizers/fertilizer-physical-state";
import { isFertilizerPackageQuantityUnit } from "../../../domain/fertilizers/fertilizer-package-quantity-unit";
import type { FertilizerPhysicalPropertiesStatus } from "../../../domain/fertilizers/fertilizer-physical-properties-status";
import { isFertilizerPhysicalPropertiesStatus } from "../../../domain/fertilizers/fertilizer-physical-properties-status";

export type PersistedFertilizerRecord = Fertilizer & {
  readonly nameKey: string;
  /** Removed from domain; stripped on read when present in legacy rows. */
  readonly densityValue?: number;
  readonly densityUnit?: string;
};

export function normalizeFertilizerNameKey(name: string): string {
  return normalizeFertilizerNameForComparison(name);
}

export function toPersistedFertilizerRecord(fertilizer: Fertilizer): PersistedFertilizerRecord {
  return {
    ...fertilizer,
    nameKey: normalizeFertilizerNameKey(fertilizer.name),
  };
}

type LegacyFertilizerRow = Omit<Fertilizer, "physicalPropertiesStatus"> & {
  physicalPropertiesStatus?: FertilizerPhysicalPropertiesStatus;
  densityValue?: number;
  densityUnit?: string;
};

export function toFertilizer(record: PersistedFertilizerRecord): Fertilizer {
  const { nameKey: _nameKey, densityValue: _dv, densityUnit: _du, ...raw } = record;
  const row = raw as LegacyFertilizerRow;

  if (
    row.physicalPropertiesStatus !== undefined &&
    isFertilizerPhysicalPropertiesStatus(row.physicalPropertiesStatus) &&
    row.physicalPropertiesStatus === "COMPLETE"
  ) {
    return rehydrateFertilizer({
      id: row.id,
      name: row.name,
      ...(row.description !== undefined ? { description: row.description } : {}),
      physicalState: row.physicalState,
      physicalPropertiesStatus: "COMPLETE",
      packageQuantityValue: row.packageQuantityValue,
      packageQuantityUnit: row.packageQuantityUnit,
      netWeightGrams: row.netWeightGrams,
      ...(row.waterSolubilityGramsPerLiterAt20C !== undefined
        ? { waterSolubilityGramsPerLiterAt20C: row.waterSolubilityGramsPerLiterAt20C }
        : {}),
      ...(row.aqueousSolutionPhOnePercent !== undefined
        ? { aqueousSolutionPhOnePercent: row.aqueousSolutionPhOnePercent }
        : {}),
      ...(row.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
        ? {
            aqueousSolutionConductivityMicrosiemensPerCm:
              row.aqueousSolutionConductivityMicrosiemensPerCm,
          }
        : {}),
      isArchived: row.isArchived,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  const physicalState = inferPhysicalState(row);
  const physicalPropertiesStatus: FertilizerPhysicalPropertiesStatus =
    row.physicalPropertiesStatus !== undefined &&
    isFertilizerPhysicalPropertiesStatus(row.physicalPropertiesStatus)
      ? row.physicalPropertiesStatus
      : "NEEDS_REGISTRATION";

  return rehydrateFertilizer({
    id: row.id,
    name: row.name,
    ...(row.description !== undefined ? { description: row.description } : {}),
    physicalState,
    physicalPropertiesStatus,
    ...(row.packageQuantityValue !== undefined && row.packageQuantityUnit !== undefined
      ? {
          packageQuantityValue: row.packageQuantityValue,
          packageQuantityUnit: row.packageQuantityUnit,
        }
      : {}),
    ...(row.netWeightGrams !== undefined ? { netWeightGrams: row.netWeightGrams } : {}),
    ...(row.waterSolubilityGramsPerLiterAt20C !== undefined
      ? { waterSolubilityGramsPerLiterAt20C: row.waterSolubilityGramsPerLiterAt20C }
      : {}),
    ...(row.aqueousSolutionPhOnePercent !== undefined
      ? { aqueousSolutionPhOnePercent: row.aqueousSolutionPhOnePercent }
      : {}),
    ...(row.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
      ? {
          aqueousSolutionConductivityMicrosiemensPerCm:
            row.aqueousSolutionConductivityMicrosiemensPerCm,
        }
      : {}),
    isArchived: row.isArchived,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function inferPhysicalState(row: {
  physicalState?: FertilizerPhysicalState;
  densityValue?: number;
  densityUnit?: string;
}): FertilizerPhysicalState {
  if (row.physicalState !== undefined && isFertilizerPhysicalState(row.physicalState)) {
    return row.physicalState;
  }
  if (row.densityValue !== undefined && row.densityUnit !== undefined) {
    return "LIQUID";
  }
  return "SOLID";
}

export function isCompletePersistedPackage(
  row: Pick<
    LegacyFertilizerRow,
    "packageQuantityValue" | "packageQuantityUnit" | "netWeightGrams" | "physicalState"
  >,
): boolean {
  if (
    row.packageQuantityValue === undefined ||
    row.packageQuantityUnit === undefined ||
    row.netWeightGrams === undefined
  ) {
    return false;
  }
  if (!isFertilizerPackageQuantityUnit(row.packageQuantityUnit)) {
    return false;
  }
  const expected = row.physicalState === "LIQUID" ? "ML" : "G";
  if (row.packageQuantityUnit !== expected) {
    return false;
  }
  if (row.physicalState === "SOLID" && row.netWeightGrams !== row.packageQuantityValue) {
    return false;
  }
  return Number.isFinite(row.packageQuantityValue) && Number.isFinite(row.netWeightGrams);
}