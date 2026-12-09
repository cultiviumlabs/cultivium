import { DomainError } from "../shared/domain-error";
import type { QuantityUnit } from "../dosage-units/quantity-unit";
import {
  isReferenceVolumeUnit,
  type ReferenceVolumeUnit,
} from "../dosage-units/reference-volume-unit";
import { DosageErrorCode } from "./nutrition-program-error-codes";

export type DosageRatePerLiterUnit = "G_PER_L" | "ML_PER_L";

export type DosageRatePerLiter = {
  readonly amountPerLiter: number;
  readonly rateUnit: DosageRatePerLiterUnit;
};

export function normalizeDosageQuantityPerLiter(
  quantity: number,
  quantityUnit: QuantityUnit,
  referenceVolume: number,
  referenceVolumeUnit: ReferenceVolumeUnit | string,
): DosageRatePerLiter {
  if (!Number.isFinite(referenceVolume) || referenceVolume <= 0) {
    throw new DomainError(
      DosageErrorCode.REFERENCE_VOLUME_INVALID,
      "Dosage reference volume must be finite and strictly positive.",
    );
  }
  if (typeof referenceVolumeUnit !== "string" || !isReferenceVolumeUnit(referenceVolumeUnit)) {
    throw new DomainError(
      DosageErrorCode.REFERENCE_VOLUME_UNIT_INVALID,
      "Dosage reference volume unit must be L.",
    );
  }
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new DomainError(
      DosageErrorCode.QUANTITY_INVALID,
      "Dosage quantity must be finite and greater than or equal to zero.",
    );
  }

  const amountPerLiter = quantity / referenceVolume;
  return {
    amountPerLiter,
    rateUnit: quantityUnit === "G" ? "G_PER_L" : "ML_PER_L",
  };
}