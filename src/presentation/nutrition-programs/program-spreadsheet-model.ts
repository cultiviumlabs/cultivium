import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { defaultWeekLabel } from "../../domain/nutrition-programs/program-defaults";
import { resolveFertilizerPlanningQuantityUnit } from "../../domain/fertilizers/fertilizer-planning-quantity-unit";
import { sortFertilizerIdsForProgramDisplay } from "../../domain/nutrition-programs/fertilizer-display-order";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import type { Dosage } from "../../domain/nutrition-programs/dosage";

export type SpreadsheetWeekColumn = {
  readonly weekId: string;
  readonly label: string;
  readonly sortOrder: number;
  readonly recipeId: string;
};

export type SpreadsheetFertilizerRow = {
  readonly fertilizerId: string;
  readonly name: string;
  readonly unitSuffix: "g" | "mL";
  readonly quantityUnit: Dosage["quantityUnit"];
};

export type SpreadsheetCell = {
  readonly dosageId: string | null;
  readonly quantity: number;
};

export type ProgramSpreadsheetModel = {
  readonly referenceVolume: number;
  readonly columns: readonly SpreadsheetWeekColumn[];
  readonly rows: readonly SpreadsheetFertilizerRow[];
  readonly cells: ReadonlyMap<string, SpreadsheetCell>;
};

function cellKey(fertilizerId: string, recipeId: string): string {
  return `${fertilizerId}:${recipeId}`;
}

export function buildProgramSpreadsheetModel(
  detail: NutritionProgramDetail,
  fertilizersById: ReadonlyMap<string, Fertilizer>,
  referenceVolumeOverride?: number,
): ProgramSpreadsheetModel {
  const columns: SpreadsheetWeekColumn[] = [...detail.weeks]
    .sort((left, right) => left.week.sortOrder - right.week.sortOrder)
    .map((entry) => ({
      weekId: entry.week.id,
      label: entry.week.label,
      sortOrder: entry.week.sortOrder,
      recipeId: entry.recipe.id,
    }));

  const cells = new Map<string, SpreadsheetCell>();
  const fertilizerIds = new Set<string>();

  for (const week of detail.weeks) {
    const primaryByFertilizer = new Map<string, { dosage: Dosage }>();
    for (const entry of week.dosages) {
      fertilizerIds.add(entry.dosage.fertilizerId);
      const existing = primaryByFertilizer.get(entry.dosage.fertilizerId);
      if (
        existing === undefined ||
        entry.dosage.sortOrder < existing.dosage.sortOrder ||
        (entry.dosage.sortOrder === existing.dosage.sortOrder &&
          entry.dosage.id.localeCompare(existing.dosage.id) < 0)
      ) {
        primaryByFertilizer.set(entry.dosage.fertilizerId, entry);
      }
    }
    for (const [fertilizerId, { dosage }] of primaryByFertilizer) {
      cells.set(cellKey(fertilizerId, week.recipe.id), {
        dosageId: dosage.id,
        quantity: dosage.quantity,
      });
    }
  }

  const rowByFertilizerId = new Map<string, SpreadsheetFertilizerRow>();
  const nameByFertilizerId = new Map<string, string>();

  for (const fertilizerId of fertilizerIds) {
    const fromCatalog = fertilizersById.get(fertilizerId);
    const fromSnapshot = detail.weeks
      .flatMap((week) => week.dosages)
      .find((entry) => entry.dosage.fertilizerId === fertilizerId)?.snapshot.fertilizerName;

    const name = fromCatalog?.name ?? fromSnapshot ?? "Unknown fertilizer";
    const quantityUnit = fromCatalog
      ? resolveFertilizerPlanningQuantityUnit(fromCatalog)
      : (detail.weeks
          .flatMap((w) => w.dosages)
          .find((d) => d.dosage.fertilizerId === fertilizerId)?.dosage.quantityUnit ?? "G");

    nameByFertilizerId.set(fertilizerId, name);
    rowByFertilizerId.set(fertilizerId, {
      fertilizerId,
      name,
      unitSuffix: quantityUnit === "ML" ? "mL" : "g",
      quantityUnit,
    });
  }

  const sortedFertilizerIds = sortFertilizerIdsForProgramDisplay(
    [...fertilizerIds],
    nameByFertilizerId,
    detail.program.fertilizerDisplayOrderIds,
  );
  const rows: SpreadsheetFertilizerRow[] = sortedFertilizerIds
    .map((fertilizerId) => rowByFertilizerId.get(fertilizerId))
    .filter((row): row is SpreadsheetFertilizerRow => row !== undefined);

  for (const row of rows) {
    for (const column of columns) {
      const key = cellKey(row.fertilizerId, column.recipeId);
      if (!cells.has(key)) {
        cells.set(key, { dosageId: null, quantity: 0 });
      }
    }
  }

  return {
    referenceVolume: referenceVolumeOverride ?? detail.program.referenceVolume,
    columns,
    rows,
    cells,
  };
}

export function getSpreadsheetCell(
  model: ProgramSpreadsheetModel,
  fertilizerId: string,
  recipeId: string,
): SpreadsheetCell {
  return model.cells.get(cellKey(fertilizerId, recipeId)) ?? { dosageId: null, quantity: 0 };
}

export type SpreadsheetDosageDraftParseResult =
  | { readonly ok: true; readonly quantity: number }
  | { readonly ok: false; readonly message: string };

/** Parses a cell draft for commit; aligns with domain dosage quantity rules (finite, >= 0). */
export function parseSpreadsheetDosageDraft(draft: string): SpreadsheetDosageDraftParseResult {
  const trimmed = draft.trim();
  if (trimmed.length === 0) {
    return { ok: true, quantity: 0 };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { ok: false, message: "Enter a valid amount (zero or greater)." };
  }
  if (parsed < 0) {
    return { ok: false, message: "Amount cannot be negative." };
  }
  return { ok: true, quantity: parsed };
}

export type DosageSeriesPasteParseResult =
  | { readonly kind: "not-series" }
  | { readonly kind: "series"; readonly ok: true; readonly quantities: readonly number[] }
  | { readonly kind: "series"; readonly ok: false; readonly message: string };

/** Parses multi-token whitespace-separated dosage paste; single-token input is not a series. */
export function parseDosageSeriesPaste(text: string): DosageSeriesPasteParseResult {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { kind: "not-series" };
  }
  const segments = trimmed.split(/\s+/);
  if (segments.length < 2) {
    return { kind: "not-series" };
  }
  const quantities: number[] = [];
  for (const segment of segments) {
    const parsed = parseSpreadsheetDosageDraft(segment);
    if (!parsed.ok) {
      return { kind: "series", ok: false, message: parsed.message };
    }
    quantities.push(parsed.quantity);
  }
  return { kind: "series", ok: true, quantities };
}

export function nextWeekSortOrder(columns: readonly SpreadsheetWeekColumn[]): number {
  if (columns.length === 0) {
    return 1;
  }
  return Math.max(...columns.map((column) => column.sortOrder)) + 1;
}

const WEEK_NUMBER_LABEL_PATTERN = /^Week\s+(\d+)$/i;

/** Suggests the next week label from existing labels; does not mutate weeks. */
export function suggestNextWeekLabel(
  existingLabels: readonly string[],
  nextSortOrder: number,
): string {
  let maxWeekNumber: number | null = null;
  for (const label of existingLabels) {
    const match = WEEK_NUMBER_LABEL_PATTERN.exec(label.trim());
    if (match === null) {
      continue;
    }
    const parsed = Number(match[1]);
    if (!Number.isFinite(parsed) || parsed < 0) {
      continue;
    }
    maxWeekNumber = maxWeekNumber === null ? parsed : Math.max(maxWeekNumber, parsed);
  }
  if (maxWeekNumber !== null) {
    return `Week ${maxWeekNumber + 1}`;
  }
  return defaultWeekLabel(nextSortOrder);
}

export type WeekHeaderDisplay =
  | { readonly kind: "week-number"; readonly weekNumber: string }
  | { readonly kind: "custom"; readonly label: string };

const WEEK_PREFIX_LABEL_PATTERN = /^Week\s+(.+)$/i;

export function parseWeekHeaderLabel(label: string): WeekHeaderDisplay {
  const trimmed = label.trim();
  const match = WEEK_PREFIX_LABEL_PATTERN.exec(trimmed);
  if (match !== null) {
    return { kind: "week-number", weekNumber: match[1] ?? "" };
  }
  return { kind: "custom", label: trimmed };
}

/** Sticky first column: as narrow as the longest “Name (unit)” row (auto table layout + width 1%). */
export const spreadsheetFertilizerColumnSx = {
  position: "sticky",
  left: 0,
  bgcolor: "background.paper",
  width: "1%",
  whiteSpace: "nowrap",
  px: 1,
  py: 0.75,
} as const;

/** Minimum width for week columns (dosage readability and touch targets). */
export const spreadsheetWeekColumnWidthPx = 72;

/** Week columns use a fixed minimum width; the grid scrolls horizontally when needed. */
export const spreadsheetWeekColumnSx = {
  width: spreadsheetWeekColumnWidthPx,
  minWidth: spreadsheetWeekColumnWidthPx,
  maxWidth: spreadsheetWeekColumnWidthPx,
  boxSizing: "border-box",
  px: 0.25,
  py: 0.5,
} as const;