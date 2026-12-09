import { type NutrientCategory } from "./category";
import {
  createNutrient,
  type Nutrient,
  type NutrientDependencies,
} from "./nutrient";

export const NUTRIENT_SEED_DEFINITIONS = [
  {
    id: "bbe4eaf5-4086-4df4-8a06-139dd39fd79d",
    symbol: "N",
    name: "Nitrogen",
    category: "macronutriente",
  },
  {
    id: "6d36bcd9-ec41-4649-90c6-85ba21683bf9",
    symbol: "P",
    name: "Phosphorus",
    category: "macronutriente",
  },
  {
    id: "f57c4667-006e-4002-87a5-58c5bf25e02c",
    symbol: "K",
    name: "Potassium",
    category: "macronutriente",
  },
  {
    id: "0292503f-5a07-4ff8-a71f-1355b96f5639",
    symbol: "Ca",
    name: "Calcium",
    category: "macronutriente",
  },
  {
    id: "d22feff6-b3f6-4d69-a033-7321a142a670",
    symbol: "Mg",
    name: "Magnesium",
    category: "macronutriente",
  },
  {
    id: "d7864a25-5b46-4e06-8c60-871d7eaf4f71",
    symbol: "S",
    name: "Sulfur",
    category: "macronutriente",
  },
  {
    id: "f181e5a2-b61b-44f2-b0dd-f14ab56c8c40",
    symbol: "Fe",
    name: "Iron",
    category: "micronutriente",
  },
  {
    id: "d86684e9-a413-42b6-9eb4-04b1ad6e70fd",
    symbol: "Mn",
    name: "Manganese",
    category: "micronutriente",
  },
  {
    id: "08c53281-4363-4c82-ae15-9f56fe2f090b",
    symbol: "Zn",
    name: "Zinc",
    category: "micronutriente",
  },
  {
    id: "43b4f36f-3422-43eb-a8d2-5253033d724f",
    symbol: "B",
    name: "Boron",
    category: "micronutriente",
  },
  {
    id: "619ba210-2092-40f2-a577-6a73631c127d",
    symbol: "Cu",
    name: "Copper",
    category: "micronutriente",
  },
  {
    id: "715a46a1-085b-40db-badb-49b174f30dd4",
    symbol: "Co",
    name: "Cobalt",
    category: "micronutriente",
  },
  {
    id: "b5e75c23-ba7d-48f7-84ff-f7a9469c58b3",
    symbol: "Mo",
    name: "Molybdenum",
    category: "micronutriente",
  },
  {
    id: "16908683-d0f0-4f8f-a15c-637d18b4d3ae",
    symbol: "Cl",
    name: "Chlorine",
    category: "micronutriente",
  },
  {
    id: "80281273-4878-454b-bbbb-a0fb489d56e4",
    symbol: "Si",
    name: "Silicon",
    category: "benéfico",
  },
  {
    id: "bd13b65c-3e35-4e59-96bd-94ed1dfe8bcb",
    symbol: "Na",
    name: "Sodium",
    category: "benéfico",
  },
] as const satisfies ReadonlyArray<{
  id: string;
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
        {
          ...dependencies,
          createId: () => definition.id,
        },
      ),
    );
  }
  return catalog;
}