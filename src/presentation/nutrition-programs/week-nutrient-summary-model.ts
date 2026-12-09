import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import {
  aggregateRecipeNutrientDeliveries,
  dosageSnapshotToDeliveryInput,
} from "../../domain/recipe-nutrient-delivery";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import { formatDisplayNumber } from "../format/format-display-number";

export type WeekNutrientSummaryLine = {
  readonly nutrientId: string;
  readonly symbol: string;
  /** Element concentration in milligrams per liter of program solution (reference batch). */
  readonly amountMgPerLiter: number | null;
  /** Total element mass in milligrams for the full reference batch volume. */
  readonly amountMgInBatch: number | null;
  readonly unavailable: boolean;
};

/** Primary display order for the program week nutrient card. */
const PRIMARY_NUTRIENT_SYMBOL_ORDER = ["N", "P", "K", "Ca", "Mg"] as const;

function compareNutrientSymbolsForSummary(leftSymbol: string, rightSymbol: string): number {
  const leftPrimary = PRIMARY_NUTRIENT_SYMBOL_ORDER.indexOf(
    leftSymbol as (typeof PRIMARY_NUTRIENT_SYMBOL_ORDER)[number],
  );
  const rightPrimary = PRIMARY_NUTRIENT_SYMBOL_ORDER.indexOf(
    rightSymbol as (typeof PRIMARY_NUTRIENT_SYMBOL_ORDER)[number],
  );
  const leftRank = leftPrimary >= 0 ? leftPrimary : PRIMARY_NUTRIENT_SYMBOL_ORDER.length;
  const rightRank = rightPrimary >= 0 ? rightPrimary : PRIMARY_NUTRIENT_SYMBOL_ORDER.length;
  if (leftRank !== rightRank) {
    return leftRank - rightRank;
  }
  return leftSymbol.localeCompare(rightSymbol);
}

export function formatNutrientAmountMgPerLiter(amountMgPerLiter: number): string {
  const maximumFractionDigits = amountMgPerLiter >= 100 ? 0 : 2;
  const formatted = formatDisplayNumber(amountMgPerLiter, {
    maximumFractionDigits,
    useGrouping: amountMgPerLiter >= 1000,
  });
  return `${formatted} mg/L`;
}

export function formatNutrientAmountMg(amountMg: number): string {
  const maximumFractionDigits = amountMg >= 100 ? 0 : 2;
  const formatted = formatDisplayNumber(amountMg, {
    maximumFractionDigits,
    useGrouping: amountMg >= 1000,
  });
  return `${formatted} mg`;
}

/** Uses a positive draft value for live preview; falls back to the persisted program volume when invalid. */
export function resolveReferenceVolumeForCalculation(
  referenceVolumeDraft: string,
  persistedReferenceVolume: number,
): number {
  const parsed = Number(referenceVolumeDraft);
  if (referenceVolumeDraft.trim().length === 0 || !Number.isFinite(parsed) || parsed <= 0) {
    return persistedReferenceVolume;
  }
  return parsed;
}

export function isValidReferenceVolumeDraft(referenceVolumeDraft: string): boolean {
  const parsed = Number(referenceVolumeDraft);
  return referenceVolumeDraft.trim().length > 0 && Number.isFinite(parsed) && parsed > 0;
}

export function effectiveSpreadsheetCellQuantity(
  fertilizerId: string,
  recipeId: string,
  committedQuantity: number,
  cellDrafts: Readonly<Record<string, string>>,
): number {
  const key = `${fertilizerId}:${recipeId}`;
  const draft = cellDrafts[key];
  if (draft === undefined) {
    return committedQuantity;
  }
  const parsed = Number(draft);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return committedQuantity;
  }
  return parsed;
}

export function buildWeekNutrientSummary(
  detail: NutritionProgramDetail,
  weekId: string,
  cellDrafts: Readonly<Record<string, string>>,
  nutrients: readonly Nutrient[],
  referenceVolume: number = detail.program.referenceVolume,
): readonly WeekNutrientSummaryLine[] {
  const weekEntry = detail.weeks.find((entry) => entry.week.id === weekId);
  if (weekEntry === undefined) {
    return [];
  }

  const nutrientById = new Map(nutrients.map((item) => [item.id, item]));
  const planNutrientIds = new Set<string>();
  for (const week of detail.weeks) {
    for (const { snapshot } of week.dosages) {
      for (const entry of snapshot.compositionEntries) {
        planNutrientIds.add(entry.nutrientId);
      }
    }
  }

  const dosageInputs = weekEntry.dosages.flatMap(({ dosage, snapshot }) => {
    const input = dosageSnapshotToDeliveryInput(
      {
        quantity: effectiveSpreadsheetCellQuantity(
          dosage.fertilizerId,
          weekEntry.recipe.id,
          dosage.quantity,
          cellDrafts,
        ),
        quantityUnit: dosage.quantityUnit,
      },
      snapshot,
    );
    return input === undefined ? [] : [input];
  });

  const { deliveries, unavailableNutrientIds } = aggregateRecipeNutrientDeliveries(
    referenceVolume,
    dosageInputs,
  );
  const deliveryByNutrient = new Map(deliveries.map((line) => [line.nutrientId, line.amountMg]));
  const unavailableSet = new Set(unavailableNutrientIds);

  const lines: WeekNutrientSummaryLine[] = [...planNutrientIds].map((nutrientId) => {
    const nutrient = nutrientById.get(nutrientId);
    const symbol = nutrient?.symbol ?? "?";
    if (unavailableSet.has(nutrientId)) {
      return {
        nutrientId,
        symbol,
        amountMgPerLiter: null,
        amountMgInBatch: null,
        unavailable: true,
      };
    }
    const batchMg = deliveryByNutrient.get(nutrientId) ?? 0;
    return {
      nutrientId,
      symbol,
      amountMgPerLiter: batchMg / referenceVolume,
      amountMgInBatch: batchMg,
      unavailable: false,
    };
  });

  lines.sort((left, right) => compareNutrientSymbolsForSummary(left.symbol, right.symbol));

  return lines;
}

export function defaultSummaryWeekId(detail: NutritionProgramDetail): string | null {
  if (detail.weeks.length === 0) {
    return null;
  }
  const sorted = [...detail.weeks].sort((a, b) => a.week.sortOrder - b.week.sortOrder);
  return sorted[0]?.week.id ?? null;
}

function sortedWeekIds(detail: NutritionProgramDetail): readonly string[] {
  return [...detail.weeks]
    .sort((a, b) => a.week.sortOrder - b.week.sortOrder)
    .map((entry) => entry.week.id);
}

/** Keeps the current selection when still valid; otherwise selects the first week in program order. */
export function reconcileSelectedWeekId(
  currentSelectedWeekId: string | null,
  detail: NutritionProgramDetail,
): string | null {
  const sorted = sortedWeekIds(detail);
  if (sorted.length === 0) {
    return null;
  }
  if (currentSelectedWeekId !== null && sorted.includes(currentSelectedWeekId)) {
    return currentSelectedWeekId;
  }
  return sorted[0] ?? null;
}

/**
 * When removing a week, preserves selection if another week stays selected; otherwise picks the
 * nearest remaining column (same index when possible).
 */
export function selectedWeekIdAfterRemoval(
  detail: NutritionProgramDetail,
  removedWeekId: string,
  currentSelectedWeekId: string | null,
): string | null {
  const sorted = [...detail.weeks].sort((a, b) => a.week.sortOrder - b.week.sortOrder);
  const remaining = sorted.filter((entry) => entry.week.id !== removedWeekId);
  if (remaining.length === 0) {
    return null;
  }
  if (currentSelectedWeekId !== null && currentSelectedWeekId !== removedWeekId) {
    return currentSelectedWeekId;
  }
  const removedIndex = sorted.findIndex((entry) => entry.week.id === removedWeekId);
  const pickIndex = Math.min(Math.max(removedIndex, 0), remaining.length - 1);
  return remaining[pickIndex]?.week.id ?? null;
}