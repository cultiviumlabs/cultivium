import { type NutrientCategory } from "./category";
import {
  createNutrient,
  type Nutrient,
  type NutrientDependencies,
} from "./nutrient";

export const NUTRIENT_SEED_DEFINITIONS = [
  { symbol: "N", name: "Nitrogen", category: "macronutriente" },
  { symbol: "P", name: "Phosphorus", category: "macronutriente" },
  { symbol: "K", name: "Potassium", category: "macronutriente" },
  { symbol: "Ca", name: "Calcium", category: "macronutriente" },
  { symbol: "Mg", name: "Magnesium", category: "macronutriente" },
  { symbol: "S", name: "Sulfur", category: "macronutriente" },
  { symbol: "Fe", name: "Iron", category: "micronutriente" },
  { symbol: "Mn", name: "Manganese", category: "micronutriente" },
  { symbol: "Zn", name: "Zinc", category: "micronutriente" },
  { symbol: "B", name: "Boron", category: "micronutriente" },
  { symbol: "Cu", name: "Copper", category: "micronutriente" },
  { symbol: "Co", name: "Cobalt", category: "micronutriente" },
  { symbol: "Mo", name: "Molybdenum", category: "micronutriente" },
  { symbol: "Cl", name: "Chlorine", category: "micronutriente" },
  { symbol: "Si", name: "Silicon", category: "benéfico" },
  { symbol: "Na", name: "Sodium", category: "benéfico" },
] as const satisfies ReadonlyArray<{
  symbol: string;
  name: string;
  category: NutrientCategory;
}>;

export function createNutrientSeed(
  dependencies: Partial<NutrientDependencies> = {},
): Nutrient[] {
  const catalog: Nutrient[] = [];
  for (const definition of NUTRIENT_SEED_DEFINITIONS) {
    catalog.push(
      createNutrient(
        {
          name: definition.name,
          symbol: definition.symbol,
          category: definition.category,
        },
        catalog,
        dependencies,
      ),
    );
  }
  return catalog;
}
