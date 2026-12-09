import { DomainError } from "../shared/domain-error";
import { isUuidV4, generateUuidV4 } from "../shared/uuid";
import type { FertilizerPackageQuantityUnit } from "../fertilizers/fertilizer-package-quantity-unit";
import type { FertilizerPhysicalState } from "../fertilizers/fertilizer-physical-state";
import { assertValidApplicationCapture, type ApplicationCapture } from "./application-capture";
import { DosageSnapshotErrorCode } from "./dosage-snapshot-error-codes";
import type { PriceCapture } from "./price-capture";
import { assertValidPriceCapture } from "./price-capture";
import type { SnapshotCompositionEntry } from "./snapshot-composition-entry";
import type { SnapshotOrigin } from "./snapshot-origin";
import { isSnapshotOrigin } from "./snapshot-origin";

export type DosageSnapshot = {
  readonly id: string;
  readonly fertilizerId: string;
  readonly fertilizerName: string;
  readonly compositionEntries: readonly SnapshotCompositionEntry[];
  readonly physicalState: FertilizerPhysicalState;
  readonly packageQuantityValue?: number;
  readonly packageQuantityUnit?: FertilizerPackageQuantityUnit;
  readonly netWeightGrams?: number;
  readonly priceCapture: PriceCapture;
  readonly snapshotOrigin: SnapshotOrigin;
  readonly applicationCapture: ApplicationCapture;
  readonly createdAt: string;
};

export type DosageSnapshotClock = {
  now: () => Date;
};

export type DosageSnapshotIdentity = {
  createId: () => string;
};

export type DosageSnapshotDependencies = DosageSnapshotClock & DosageSnapshotIdentity;

const defaultDependencies: DosageSnapshotDependencies = {
  now: () => new Date(),
  createId: generateUuidV4,
};

export function resolveDosageSnapshotDependencies(
  overrides: Partial<DosageSnapshotDependencies> = {},
): DosageSnapshotDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function assertValidDosageSnapshotRecord(snapshot: DosageSnapshot): void {
  if (!isUuidV4(snapshot.id)) {
    throw new DomainError(
      DosageSnapshotErrorCode.ID_INVALID,
      "Dosage snapshot id must be a version 4 UUID.",
    );
  }
  if (!isUuidV4(snapshot.fertilizerId)) {
    throw new DomainError(
      DosageSnapshotErrorCode.FERTILIZER_ID_INVALID,
      "Dosage snapshot fertilizer id must be a version 4 UUID.",
    );
  }
  if (snapshot.fertilizerName.trim().length === 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.FERTILIZER_NAME_REQUIRED,
      "Dosage snapshot fertilizer name is required.",
    );
  }
  if (!isSnapshotOrigin(snapshot.snapshotOrigin)) {
    throw new DomainError(
      DosageSnapshotErrorCode.ORIGIN_INVALID,
      "Dosage snapshot origin is invalid.",
    );
  }
  if (snapshot.compositionEntries.length === 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.COMPOSITION_REQUIRED,
      "Dosage snapshot must capture at least one valid composition entry.",
    );
  }
  assertValidPriceCapture(snapshot.priceCapture);
  assertValidApplicationCapture(snapshot.applicationCapture, {
    pricePresent: snapshot.priceCapture.status === "PRESENT",
  });
  if (
    snapshot.priceCapture.status === "PRESENT" &&
    snapshot.applicationCapture.captureDate !== snapshot.priceCapture.effectiveDate
  ) {
    throw new DomainError(
      DosageSnapshotErrorCode.CAPTURE_DATE_MISMATCH,
      "Application capture date must match price effective date when price is present.",
    );
  }
  const hasPackage =
    snapshot.packageQuantityValue !== undefined ||
    snapshot.packageQuantityUnit !== undefined ||
    snapshot.netWeightGrams !== undefined;
  if (!hasPackage) {
    return;
  }
  if (
    snapshot.packageQuantityValue === undefined ||
    snapshot.packageQuantityUnit === undefined ||
    snapshot.netWeightGrams === undefined
  ) {
    throw new DomainError(
      DosageSnapshotErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
      "Dosage snapshot package capture must include quantity, unit, and net weight together.",
    );
  }
  if (!Number.isFinite(snapshot.packageQuantityValue) || snapshot.packageQuantityValue <= 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.PACKAGE_QUANTITY_INVALID,
      "Dosage snapshot package quantity must be positive and finite.",
    );
  }
  if (!Number.isFinite(snapshot.netWeightGrams) || snapshot.netWeightGrams <= 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.NET_WEIGHT_INVALID,
      "Dosage snapshot net weight must be positive and finite.",
    );
  }
  if (snapshot.physicalState === "SOLID" && snapshot.netWeightGrams !== snapshot.packageQuantityValue) {
    throw new DomainError(
      DosageSnapshotErrorCode.NET_WEIGHT_INVALID,
      "Solid snapshot net weight must match package content in grams.",
    );
  }
}