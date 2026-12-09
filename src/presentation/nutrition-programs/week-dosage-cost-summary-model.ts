import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import {
  formatDosageCostMoney,
  resolveDosageLineCostAmount,
} from "./dosage-display-model";
import { effectiveSpreadsheetCellQuantity } from "./week-nutrient-summary-model";

export type WeekDosageCostSummaryStatus =
  | "full"
  | "partial"
  | "unavailable"
  | "mixed_currency"
  | "empty";

export type WeekDosageCostSummary = {
  readonly status: WeekDosageCostSummaryStatus;
  readonly totalAmount: number | null;
  readonly currencyCode: string | null;
  readonly includedCount: number;
  readonly excludedCount: number;
  /** Third-column label for the Cost row. */
  readonly totalDisplay: string;
  readonly warningMessage: string | null;
};

export function buildWeekDosageCostSummary(
  detail: NutritionProgramDetail,
  weekId: string,
  cellDrafts: Readonly<Record<string, string>>,
  fertilizersById: ReadonlyMap<string, Fertilizer>,
  catalogPricesByFertilizerId: ReadonlyMap<string, FertilizerPrice>,
): WeekDosageCostSummary {
  const weekEntry = detail.weeks.find((entry) => entry.week.id === weekId);
  if (weekEntry === undefined || weekEntry.dosages.length === 0) {
    return emptyWeekCostSummary();
  }

  let includedCount = 0;
  let excludedCount = 0;
  const lineTotals: { readonly amount: number; readonly currencyCode: string }[] = [];

  for (const { dosage, snapshot } of weekEntry.dosages) {
    const quantity = effectiveSpreadsheetCellQuantity(
      dosage.fertilizerId,
      weekEntry.recipe.id,
      dosage.quantity,
      cellDrafts,
    );
    const fertilizer = fertilizersById.get(dosage.fertilizerId);
    const lineCost = resolveDosageLineCostAmount({
      snapshot,
      quantity,
      quantityUnit: dosage.quantityUnit,
      fertilizer,
      catalogPrice: catalogPricesByFertilizerId.get(dosage.fertilizerId),
    });
    if (lineCost === undefined) {
      excludedCount += 1;
      continue;
    }
    includedCount += 1;
    lineTotals.push({
      amount: lineCost.lineTotalAmount,
      currencyCode: lineCost.currencyCode,
    });
  }

  if (includedCount === 0) {
    return {
      status: "unavailable",
      totalAmount: null,
      currencyCode: null,
      includedCount: 0,
      excludedCount,
      totalDisplay: "Cost unavailable",
      warningMessage:
        excludedCount > 0
          ? "Cost unavailable — no price for any fertilizer in this week"
          : null,
    };
  }

  const currencyCodes = new Set(lineTotals.map((entry) => entry.currencyCode));
  if (currencyCodes.size > 1) {
    return {
      status: "mixed_currency",
      totalAmount: null,
      currencyCode: null,
      includedCount,
      excludedCount,
      totalDisplay: "Cost unavailable",
      warningMessage: "Costs cannot be summed across currencies",
    };
  }

  const currencyCode = lineTotals[0]?.currencyCode ?? null;
  const totalAmount = lineTotals.reduce((sum, entry) => sum + entry.amount, 0);
  const formatted = currencyCode === null ? "—" : `${formatDosageCostMoney(totalAmount)} ${currencyCode}`;
  const isPartial = excludedCount > 0;

  return {
    status: isPartial ? "partial" : "full",
    totalAmount,
    currencyCode,
    includedCount,
    excludedCount,
    totalDisplay: formatted,
    warningMessage: isPartial
      ? partialTotalWarningMessage(excludedCount)
      : null,
  };
}

function emptyWeekCostSummary(): WeekDosageCostSummary {
  return {
    status: "empty",
    totalAmount: 0,
    currencyCode: null,
    includedCount: 0,
    excludedCount: 0,
    totalDisplay: "—",
    warningMessage: null,
  };
}

function partialTotalWarningMessage(excludedCount: number): string {
  const noun = excludedCount === 1 ? "fertilizer" : "fertilizers";
  return `Partial total — ${excludedCount} ${noun} without price`;
}