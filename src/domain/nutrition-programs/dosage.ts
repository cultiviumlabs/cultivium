import { DomainError } from "../shared/domain-error";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import { isQuantityUnit, type QuantityUnit } from "../dosage-units/quantity-unit";
import { DosageErrorCode } from "./nutrition-program-error-codes";

export type Dosage = {
  readonly id: string;
  readonly recipeId: string;
  readonly fertilizerId: string;
  readonly activeSnapshotId: string;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly sortOrder: number;
};

export type CreateDosageInput = {
  recipeId: string;
  fertilizerId: string;
  activeSnapshotId: string;
  quantity: number;
  quantityUnit: QuantityUnit | string;
  sortOrder: number;
};

export type UpdateDosageApplicationInput = {
  quantity?: number;
  quantityUnit?: QuantityUnit | string;
};

export type DosageIdentity = { createId: () => string };

const defaultIdentity: DosageIdentity = { createId: generateUuidV4 };

function resolveDosageIdentity(identity: Partial<DosageIdentity>): DosageIdentity {
  return { createId: identity.createId ?? defaultIdentity.createId };
}

export function createDosage(input: CreateDosageInput, identity: Partial<DosageIdentity> = {}): Dosage {
  const resolved = resolveDosageIdentity(identity);
  const dosage: Dosage = {
    id: resolved.createId(),
    recipeId: input.recipeId,
    fertilizerId: input.fertilizerId,
    activeSnapshotId: input.activeSnapshotId,
    quantity: input.quantity,
    quantityUnit: parseQuantityUnit(input.quantityUnit),
    sortOrder: input.sortOrder,
  };
  assertValidDosageRecord(dosage);
  return dosage;
}

export function updateDosageApplication(
  current: Dosage,
  patch: UpdateDosageApplicationInput,
): Dosage {
  assertValidDosageRecord(current);
  const next: Dosage = {
    ...current,
    quantity: patch.quantity === undefined ? current.quantity : patch.quantity,
    quantityUnit:
      patch.quantityUnit === undefined ? current.quantityUnit : parseQuantityUnit(patch.quantityUnit),
  };
  if (!hasDosageApplicationChange(current, next)) {
    return current;
  }
  assertValidDosageRecord(next);
  return next;
}

export function replaceDosageFertilizer(
  current: Dosage,
  fertilizerId: string,
  activeSnapshotId: string,
): Dosage {
  assertValidDosageRecord(current);
  if (!isUuidV4(fertilizerId)) {
    throw new DomainError(DosageErrorCode.FERTILIZER_ID_INVALID, "Dosage fertilizer id must be UUID v4.");
  }
  if (!isUuidV4(activeSnapshotId)) {
    throw new DomainError(DosageErrorCode.SNAPSHOT_ID_INVALID, "Dosage snapshot id must be UUID v4.");
  }
  const next: Dosage = {
    ...current,
    fertilizerId,
    activeSnapshotId,
  };
  assertValidDosageRecord(next);
  return next;
}

export function attachActiveSnapshot(current: Dosage, activeSnapshotId: string): Dosage {
  if (!isUuidV4(activeSnapshotId)) {
    throw new DomainError(DosageErrorCode.SNAPSHOT_ID_INVALID, "Dosage snapshot id must be UUID v4.");
  }
  return { ...current, activeSnapshotId };
}

export function hasDosageApplicationChange(current: Dosage, next: Dosage): boolean {
  return current.quantity !== next.quantity || current.quantityUnit !== next.quantityUnit;
}

export function assertValidDosageRecord(dosage: Dosage): void {
  if (!isUuidV4(dosage.id)) {
    throw new DomainError(DosageErrorCode.ID_INVALID, "Dosage id must be UUID v4.");
  }
  if (!isUuidV4(dosage.recipeId)) {
    throw new DomainError(DosageErrorCode.RECIPE_ID_INVALID, "Dosage recipe id must be UUID v4.");
  }
  if (!isUuidV4(dosage.fertilizerId)) {
    throw new DomainError(DosageErrorCode.FERTILIZER_ID_INVALID, "Dosage fertilizer id must be UUID v4.");
  }
  if (!isUuidV4(dosage.activeSnapshotId)) {
    throw new DomainError(DosageErrorCode.SNAPSHOT_ID_INVALID, "Dosage snapshot id must be UUID v4.");
  }
  if (!Number.isFinite(dosage.quantity) || dosage.quantity < 0) {
    throw new DomainError(
      DosageErrorCode.QUANTITY_INVALID,
      "Dosage quantity must be finite and greater than or equal to zero.",
    );
  }
  if (!isQuantityUnit(dosage.quantityUnit)) {
    throw new DomainError(DosageErrorCode.QUANTITY_UNIT_INVALID, "Dosage quantity unit must be G or ML.");
  }
  if (!Number.isInteger(dosage.sortOrder)) {
    throw new DomainError(DosageErrorCode.SORT_ORDER_INVALID, "Dosage sort order must be an integer.");
  }
}

function parseQuantityUnit(value: QuantityUnit | string): QuantityUnit {
  if (typeof value !== "string" || !isQuantityUnit(value)) {
    throw new DomainError(DosageErrorCode.QUANTITY_UNIT_INVALID, "Dosage quantity unit must be G or ML.");
  }
  return value;
}