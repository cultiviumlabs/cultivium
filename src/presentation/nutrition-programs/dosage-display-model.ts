import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import { deriveUnitPriceAmount } from "../../domain/dosage-snapshots/unit-price-from-package";
import { toPriceCaptureFromFertilizerPrice } from "../../domain/dosage-snapshots/price-capture-from-fertilizer-price";
import type { QuantityUnit } from "../../domain/dosage-units/quantity-unit";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import { formatDisplayCurrency, formatDosageQuantity } from "../format/format-display-number";

export type DosageCostViewModel = {
  readonly headline: string;
  readonly detail?: string;
};

export type ResolvedDosageLineCost = {
  readonly lineTotalAmount: number;
  readonly currencyCode: string;
  readonly priceDate: string;
  readonly source: "SNAPSHOT" | "CATALOG";
};

export function formatDosageApplication(
  dosage: Dosage,
  referenceVolume: number,
  referenceVolumeUnit: string = "L",
  quantity: number = dosage.quantity,
): string {
  const formattedQuantity = formatDosageQuantity(quantity);
  const formattedVolume = formatDosageQuantity(referenceVolume);
  return `${formattedQuantity} ${dosage.quantityUnit} per ${formattedVolume} ${referenceVolumeUnit}`;
}

export function formatDosageCostLine(snapshot: DosageSnapshot): string {
  return buildDosageCostViewModel({
    snapshot,
    quantity: snapshot.applicationCapture.quantity,
    quantityUnit: snapshot.applicationCapture.quantityUnit,
  }).headline;
}

export function buildDosageCostViewModel(input: {
  readonly snapshot: DosageSnapshot;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly fertilizer?: Fertilizer;
  readonly catalogPrice?: FertilizerPrice;
}): DosageCostViewModel {
  const resolved = resolveCostUnitPrice(input);
  if (resolved === undefined) {
    if (input.catalogPrice !== undefined) {
      return {
        headline:
          "Cost unavailable — the fertilizer price unit cannot be converted to this dosage unit.",
      };
    }
    return {
      headline: "Cost unavailable — no price captured",
      detail: "Register a package price for this fertilizer to estimate cost.",
    };
  }

  const total = resolved.unitPriceAmount * input.quantity;
  const formattedTotal = formatMoney(total);
  const unitLabel = input.quantityUnit === "ML" ? "mL" : "g";
  const unitPriceText = `${formatUnitPrice(resolved.unitPriceAmount)} ${resolved.currencyCode} per ${unitLabel}`;
  const amountNote = input.quantity === 0 ? `Amount is 0 · unit price ${unitPriceText}` : `Unit price ${unitPriceText}`;

  if (resolved.source === "SNAPSHOT") {
    return {
      headline: `Estimated cost ${formattedTotal} ${resolved.currencyCode} (price date ${resolved.priceDate})`,
      detail: amountNote,
    };
  }

  return {
    headline: `Estimated cost ${formattedTotal} ${resolved.currencyCode} from current catalog price (effective ${resolved.priceDate})`,
    detail: amountNote,
  };
}

export function resolveDosageLineCostAmount(input: {
  readonly snapshot: DosageSnapshot;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly fertilizer?: Fertilizer;
  readonly catalogPrice?: FertilizerPrice;
}): ResolvedDosageLineCost | undefined {
  const resolved = resolveCostUnitPrice(input);
  if (resolved === undefined) {
    return undefined;
  }
  return {
    lineTotalAmount: resolved.unitPriceAmount * input.quantity,
    currencyCode: resolved.currencyCode,
    priceDate: resolved.priceDate,
    source: resolved.source,
  };
}

export function formatDosageCostMoney(value: number): string {
  return formatMoney(value);
}

function resolveCostUnitPrice(input: {
  readonly snapshot: DosageSnapshot;
  readonly quantityUnit: QuantityUnit;
  readonly fertilizer?: Fertilizer;
  readonly catalogPrice?: FertilizerPrice;
}):
  | {
      readonly unitPriceAmount: number;
      readonly currencyCode: string;
      readonly priceDate: string;
      readonly source: "SNAPSHOT" | "CATALOG";
    }
  | undefined {
  const capture = input.snapshot.applicationCapture;
  if (
    input.snapshot.priceCapture.status === "PRESENT" &&
    capture.unitPriceAmount !== undefined &&
    capture.unitPriceCurrencyCode !== undefined
  ) {
    return {
      unitPriceAmount: capture.unitPriceAmount,
      currencyCode: capture.unitPriceCurrencyCode,
      priceDate: capture.captureDate,
      source: "SNAPSHOT",
    };
  }

  if (input.catalogPrice === undefined) {
    return undefined;
  }

  const unitPriceAmount = deriveUnitPriceAmount(
    input.quantityUnit,
    toPriceCaptureFromFertilizerPrice(input.catalogPrice),
    input.fertilizer,
  );
  if (unitPriceAmount === undefined || !Number.isFinite(unitPriceAmount) || unitPriceAmount <= 0) {
    return undefined;
  }

  return {
    unitPriceAmount,
    currencyCode: input.catalogPrice.currencyCode,
    priceDate: input.catalogPrice.effectiveDate,
    source: "CATALOG",
  };
}

function formatMoney(value: number): string {
  return formatDisplayCurrency(value);
}

function formatUnitPrice(value: number): string {
  return formatDisplayCurrency(value);
}

export function snapshotOriginUserLabel(origin: DosageSnapshot["snapshotOrigin"]): string | null {
  if (origin === "SCHEMA_MIGRATION") {
    return "Migrated snapshot";
  }
  if (origin === "USER_REVISION") {
    return "Revised dosage";
  }
  return null;
}

export function snapshotMigrationCaptureNotice(
  origin: DosageSnapshot["snapshotOrigin"],
): string | null {
  if (origin === "SCHEMA_MIGRATION") {
    return "Cost and composition were captured during data migration, not when this dosage was originally added.";
  }
  return null;
}

export function findSpreadsheetDosageEntry(
  detail: NutritionProgramDetail,
  fertilizerId: string,
  recipeId: string,
): { readonly dosage: Dosage; readonly snapshot: DosageSnapshot } | null {
  const week = detail.weeks.find((entry) => entry.recipe.id === recipeId);
  if (week === undefined) {
    return null;
  }

  let primary: { readonly dosage: Dosage; readonly snapshot: DosageSnapshot } | null = null;
  for (const entry of week.dosages) {
    if (entry.dosage.fertilizerId !== fertilizerId) {
      continue;
    }
    if (
      primary === null ||
      entry.dosage.sortOrder < primary.dosage.sortOrder ||
      (entry.dosage.sortOrder === primary.dosage.sortOrder &&
        entry.dosage.id.localeCompare(primary.dosage.id) < 0)
    ) {
      primary = entry;
    }
  }
  return primary;
}