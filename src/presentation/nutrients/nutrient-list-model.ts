import { isNutrientCategory, NUTRIENT_CATEGORIES, type Nutrient, type NutrientCategory } from "../../domain/nutrients";

export const ALL_CATEGORIES_FILTER = "all";

export const ARCHIVE_FILTER_ACTIVE = "active";
export const ARCHIVE_FILTER_ARCHIVED = "archived";
export const ARCHIVE_FILTER_ALL = "all";

export type NutrientArchiveFilter =
  | typeof ARCHIVE_FILTER_ACTIVE
  | typeof ARCHIVE_FILTER_ARCHIVED
  | typeof ARCHIVE_FILTER_ALL;

export const DEFAULT_NUTRIENT_ARCHIVE_FILTER: NutrientArchiveFilter = ARCHIVE_FILTER_ALL;

export type NutrientCategoryFilter = NutrientCategory | typeof ALL_CATEGORIES_FILTER;

export const NUTRIENT_CATEGORY_LABELS: Record<NutrientCategory, string> = {
  macronutriente: "Macronutrient",
  micronutriente: "Micronutrient",
  benéfico: "Beneficial",
};

export function formatNutrientCategory(category: NutrientCategory): string {
  return NUTRIENT_CATEGORY_LABELS[category];
}

export function formatNutrientStatus(isArchived: boolean): string {
  return isArchived ? "Archived" : "Active";
}

export function formatAtomicMass(atomicMass: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 8,
    useGrouping: false,
  }).format(atomicMass);
}

export function isNutrientCategoryFilter(value: string): value is NutrientCategoryFilter {
  return value === ALL_CATEGORIES_FILTER || isNutrientCategory(value);
}

export function isNutrientArchiveFilter(value: string): value is NutrientArchiveFilter {
  return (
    value === ARCHIVE_FILTER_ACTIVE ||
    value === ARCHIVE_FILTER_ARCHIVED ||
    value === ARCHIVE_FILTER_ALL
  );
}

function matchesNutrientArchiveFilter(nutrient: Nutrient, archiveFilter: NutrientArchiveFilter): boolean {
  if (archiveFilter === ARCHIVE_FILTER_ALL) {
    return true;
  }
  if (archiveFilter === ARCHIVE_FILTER_ACTIVE) {
    return !nutrient.isArchived;
  }
  return nutrient.isArchived;
}

export function normalizeForSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const CATEGORY_ORDER: Record<NutrientCategory, number> = {
  macronutriente: 0,
  micronutriente: 1,
  benéfico: 2,
};

export function compareNutrientsForList(left: Nutrient, right: Nutrient): number {
  const categoryDelta = CATEGORY_ORDER[left.category] - CATEGORY_ORDER[right.category];
  if (categoryDelta !== 0) {
    return categoryDelta;
  }
  return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
}

export function filterNutrients(
  nutrients: readonly Nutrient[],
  query: string,
  category: NutrientCategoryFilter,
  archiveFilter: NutrientArchiveFilter = DEFAULT_NUTRIENT_ARCHIVE_FILTER,
): readonly Nutrient[] {
  const normalizedQuery = normalizeForSearch(query);
  return nutrients
    .filter((nutrient) => {
      if (!matchesNutrientArchiveFilter(nutrient, archiveFilter)) {
        return false;
      }
      if (category !== ALL_CATEGORIES_FILTER && nutrient.category !== category) {
        return false;
      }
      if (normalizedQuery.length === 0) {
        return true;
      }
      return (
        normalizeForSearch(nutrient.name).includes(normalizedQuery) ||
        normalizeForSearch(nutrient.symbol).includes(normalizedQuery)
      );
    })
    .sort(compareNutrientsForList);
}

export { NUTRIENT_CATEGORIES };
