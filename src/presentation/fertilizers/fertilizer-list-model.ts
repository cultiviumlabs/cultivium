import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { resolveDerivedDensityGramsPerLiter } from "../../domain/fertilizers/derived-density-grams-per-liter";
import { normalizeForSearch } from "../nutrients/nutrient-list-model";
import { formatDisplayNumber } from "../format/format-display-number";

export const ARCHIVE_FILTER_ACTIVE = "active";
export const ARCHIVE_FILTER_ARCHIVED = "archived";
export const ARCHIVE_FILTER_ALL = "all";

export type FertilizerArchiveFilter =
  | typeof ARCHIVE_FILTER_ACTIVE
  | typeof ARCHIVE_FILTER_ARCHIVED
  | typeof ARCHIVE_FILTER_ALL;

export const DEFAULT_FERTILIZER_ARCHIVE_FILTER: FertilizerArchiveFilter = ARCHIVE_FILTER_ACTIVE;

export function formatFertilizerStatus(isArchived: boolean): string {
  return isArchived ? "Archived" : "Active";
}

export function formatFertilizerRegistrationStatus(fertilizer: Fertilizer): string | null {
  if (fertilizer.physicalPropertiesStatus === "NEEDS_REGISTRATION") {
    return "Package details incomplete";
  }
  return null;
}

export function formatFertilizerPackageSummary(fertilizer: Fertilizer): string | null {
  if (
    fertilizer.packageQuantityValue === undefined ||
    fertilizer.packageQuantityUnit === undefined
  ) {
    return null;
  }
  const unitLabel = fertilizer.packageQuantityUnit === "ML" ? "mL" : "g";
  const quantity = formatDisplayNumber(fertilizer.packageQuantityValue, {
    maximumFractionDigits: 8,
    useGrouping: true,
  });
  return `${quantity} ${unitLabel}`;
}

export function formatFertilizerDerivedDensity(fertilizer: Fertilizer): string | null {
  const density = resolveDerivedDensityGramsPerLiter(fertilizer);
  if (density === undefined) {
    return null;
  }
  const value = formatDisplayNumber(density, { maximumFractionDigits: 8, useGrouping: false });
  return `${value} g/L`;
}

export function isFertilizerArchiveFilter(value: string): value is FertilizerArchiveFilter {
  return (
    value === ARCHIVE_FILTER_ACTIVE ||
    value === ARCHIVE_FILTER_ARCHIVED ||
    value === ARCHIVE_FILTER_ALL
  );
}

export function matchesArchiveFilter(
  fertilizer: Fertilizer,
  archiveFilter: FertilizerArchiveFilter,
): boolean {
  if (archiveFilter === ARCHIVE_FILTER_ALL) {
    return true;
  }
  if (archiveFilter === ARCHIVE_FILTER_ACTIVE) {
    return !fertilizer.isArchived;
  }
  return fertilizer.isArchived;
}

export function compareFertilizersForList(left: Fertilizer, right: Fertilizer): number {
  return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
}

export function filterFertilizers(
  fertilizers: readonly Fertilizer[],
  query: string,
  archiveFilter: FertilizerArchiveFilter,
): readonly Fertilizer[] {
  const normalizedQuery = normalizeForSearch(query);
  return fertilizers
    .filter((fertilizer) => {
      if (!matchesArchiveFilter(fertilizer, archiveFilter)) {
        return false;
      }
      if (normalizedQuery.length === 0) {
        return true;
      }
      return normalizeForSearch(fertilizer.name).includes(normalizedQuery);
    })
    .sort(compareFertilizersForList);
}

export type FertilizersEmptyState =
  | "none"
  | "not_registered"
  | "no_search_results"
  | "no_active_filter"
  | "no_archived_filter"
  | "no_search_and_filter";

export function resolveFertilizersEmptyState(
  items: readonly Fertilizer[],
  visible: readonly Fertilizer[],
  query: string,
  archiveFilter: FertilizerArchiveFilter,
): FertilizersEmptyState {
  if (visible.length > 0) {
    return "none";
  }
  if (items.length === 0) {
    return "not_registered";
  }

  const normalizedQuery = normalizeForSearch(query);
  const hasSearch = normalizedQuery.length > 0;
  const filterMatches = items.filter((item) => matchesArchiveFilter(item, archiveFilter));

  if (filterMatches.length === 0) {
    if (archiveFilter === ARCHIVE_FILTER_ACTIVE) {
      return "no_active_filter";
    }
    if (archiveFilter === ARCHIVE_FILTER_ARCHIVED) {
      return "no_archived_filter";
    }
  }

  if (hasSearch) {
    const globalSearchMatches = items.filter((item) =>
      normalizeForSearch(item.name).includes(normalizedQuery),
    );
    if (globalSearchMatches.length === 0) {
      return "no_search_results";
    }
    return "no_search_and_filter";
  }

  return "no_search_and_filter";
}

export function emptyStateMessage(state: FertilizersEmptyState): string | null {
  switch (state) {
    case "none":
      return null;
    case "not_registered":
      return "No fertilizers are registered yet.";
    case "no_search_results":
      return "No fertilizers match your search.";
    case "no_active_filter":
      return "No active fertilizers are registered.";
    case "no_archived_filter":
      return "No archived fertilizers are registered.";
    case "no_search_and_filter":
      return "No fertilizers match the current search and archive filter.";
  }
}