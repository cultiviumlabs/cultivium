import type { QuantityUnit } from "../dosage-units/quantity-unit";
import type { ReferenceVolumeUnit } from "../dosage-units/reference-volume-unit";
import { DomainError } from "../shared/domain-error";
import { DosageSnapshotErrorCode } from "./dosage-snapshot-error-codes";
import { isCivilDateString } from "./price-capture";

export type ApplicationCapture = {
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly referenceVolume: number;
  readonly referenceVolumeUnit: ReferenceVolumeUnit;
  readonly captureDate: string;
  readonly unitPriceAmount?: number;
  readonly unitPriceCurrencyCode?: string;
};

export function assertValidApplicationCapture(
  capture: ApplicationCapture,
  options: { pricePresent: boolean },
): void {
  if (!Number.isFinite(capture.quantity) || capture.quantity < 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.APPLICATION_QUANTITY_INVALID,
      "Application capture quantity must be finite and greater than or equal to zero.",
    );
  }
  if (!Number.isFinite(capture.referenceVolume) || capture.referenceVolume <= 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.APPLICATION_REFERENCE_VOLUME_INVALID,
      "Application capture reference volume must be finite and positive.",
    );
  }
  if (!isCivilDateString(capture.captureDate)) {
    throw new DomainError(
      DosageSnapshotErrorCode.CAPTURE_DATE_INVALID,
      "Application capture date must be a civil YYYY-MM-DD date.",
    );
  }
  if (options.pricePresent) {
    if (
      capture.unitPriceAmount === undefined ||
      !Number.isFinite(capture.unitPriceAmount) ||
      capture.unitPriceAmount <= 0
    ) {
      throw new DomainError(
        DosageSnapshotErrorCode.UNIT_PRICE_UNAVAILABLE,
        "Unit price amount is required when price is present.",
      );
    }
    if (
      capture.unitPriceCurrencyCode === undefined ||
      capture.unitPriceCurrencyCode.length !== 3
    ) {
      throw new DomainError(
        DosageSnapshotErrorCode.UNIT_PRICE_UNAVAILABLE,
        "Unit price currency code is required when price is present.",
      );
    }
    return;
  }
  if (capture.unitPriceAmount !== undefined || capture.unitPriceCurrencyCode !== undefined) {
    throw new DomainError(
      DosageSnapshotErrorCode.UNIT_PRICE_UNAVAILABLE,
      "Unit price must be absent when price capture is absent.",
    );
  }
}