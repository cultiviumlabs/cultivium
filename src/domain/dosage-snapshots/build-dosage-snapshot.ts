import { DomainError } from "../shared/domain-error";
import {
  isFertilizerPackagePhysicsComplete,
  type Fertilizer,
} from "../fertilizers/fertilizer";
import type { FertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";
import type { FertilizerPrice } from "../fertilizer-prices/fertilizer-price";
import type { QuantityUnit } from "../dosage-units/quantity-unit";
import type { ReferenceVolumeUnit } from "../dosage-units/reference-volume-unit";
import { toCivilDateString } from "../fertilizer-prices/civil-date";
import {
  assertValidDosageSnapshotRecord,
  type DosageSnapshot,
  type DosageSnapshotDependencies,
  resolveDosageSnapshotDependencies,
} from "./dosage-snapshot";
import { DosageSnapshotErrorCode } from "./dosage-snapshot-error-codes";
import type { ApplicationCapture } from "./application-capture";
import type { PriceCapture } from "./price-capture";
import type { SnapshotOrigin } from "./snapshot-origin";
import { toSnapshotCompositionEntries } from "./snapshot-composition-entry";
import { deriveUnitPriceAmount } from "./unit-price-from-package";
import { toPriceCaptureFromFertilizerPrice } from "./price-capture-from-fertilizer-price";

export type BuildDosageSnapshotInput = {
  fertilizer: Fertilizer;
  compositions: readonly FertilizerComposition[];
  snapshotOrigin: SnapshotOrigin;
  quantity: number;
  quantityUnit: QuantityUnit;
  referenceVolume: number;
  referenceVolumeUnit: ReferenceVolumeUnit;
  vigentePrice?: FertilizerPrice;
  captureInstant?: Date;
};

export function buildDosageSnapshot(
  input: BuildDosageSnapshotInput,
  dependencies: Partial<DosageSnapshotDependencies> = {},
): DosageSnapshot {
  const env = resolveDosageSnapshotDependencies(dependencies);
  const fertilizerCompositions = input.compositions.filter(
    (entry) => entry.fertilizerId === input.fertilizer.id,
  );
  if (fertilizerCompositions.length === 0) {
    throw new DomainError(
      DosageSnapshotErrorCode.COMPOSITION_REQUIRED,
      "At least one valid composition entry is required to build a dosage snapshot.",
    );
  }
  if (!isFertilizerPackagePhysicsComplete(input.fertilizer)) {
    throw new DomainError(
      DosageSnapshotErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
      "Complete package quantity and net weight are required to build a dosage snapshot.",
    );
  }

  const instant = input.captureInstant ?? env.now();
  let priceCapture: PriceCapture =
    input.vigentePrice === undefined
      ? { status: "ABSENT" }
      : toPriceCaptureFromFertilizerPrice(input.vigentePrice);

  const captureDate =
    priceCapture.status === "PRESENT"
      ? priceCapture.effectiveDate
      : toCivilDateString(instant);

  const applicationCapture: ApplicationCapture = {
    quantity: input.quantity,
    quantityUnit: input.quantityUnit,
    referenceVolume: input.referenceVolume,
    referenceVolumeUnit: input.referenceVolumeUnit,
    captureDate,
  };

  let enrichedApplicationCapture: ApplicationCapture = applicationCapture;

  if (priceCapture.status === "PRESENT") {
    const unitPriceAmount = deriveUnitPriceAmount(
      input.quantityUnit,
      priceCapture,
      input.fertilizer,
    );
    if (unitPriceAmount === undefined || !Number.isFinite(unitPriceAmount) || unitPriceAmount <= 0) {
      // #region agent log
      fetch("http://127.0.0.1:7305/ingest/50941933-58b7-45c9-b168-b84ffed4786f", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "e356de" },
        body: JSON.stringify({
          sessionId: "e356de",
          runId: "post-fix",
          hypothesisId: "A",
          location: "build-dosage-snapshot.ts:unit-price-fallback",
          message: "Vigente price present but unit price not derivable; capturing price as absent",
          data: {
            fertilizerId: input.fertilizer.id,
            quantityUnit: input.quantityUnit,
            physicalState: input.fertilizer.physicalState,
            packageContentUnit:
              input.vigentePrice?.packageContentUnit ?? null,
          },
          timestamp: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
      priceCapture = { status: "ABSENT" };
    } else {
      enrichedApplicationCapture = {
        ...applicationCapture,
        unitPriceAmount,
        unitPriceCurrencyCode: priceCapture.currencyCode,
      };
    }
  }

  const snapshot: DosageSnapshot = {
    id: env.createId(),
    fertilizerId: input.fertilizer.id,
    fertilizerName: input.fertilizer.name,
    compositionEntries: toSnapshotCompositionEntries(fertilizerCompositions),
    physicalState: input.fertilizer.physicalState,
    packageQuantityValue: input.fertilizer.packageQuantityValue!,
    packageQuantityUnit: input.fertilizer.packageQuantityUnit!,
    netWeightGrams: input.fertilizer.netWeightGrams!,
    priceCapture,
    snapshotOrigin: input.snapshotOrigin,
    applicationCapture: enrichedApplicationCapture,
    createdAt: instant.toISOString(),
  };

  assertValidDosageSnapshotRecord(snapshot);
  return snapshot;
}