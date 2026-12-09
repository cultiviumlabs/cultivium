export const NUTRIENT_CATEGORIES = [
  "macronutriente",
  "micronutriente",
  "benéfico",
] as const;

export type NutrientCategory = (typeof NUTRIENT_CATEGORIES)[number];

export function isNutrientCategory(value: unknown): value is NutrientCategory {
  return (
    typeof value === "string" &&
    (NUTRIENT_CATEGORIES as readonly string[]).includes(value)
  );
}
