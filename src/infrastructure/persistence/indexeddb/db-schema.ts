export const CULTIVIUM_DB_NAME = "cultivium";
export const CULTIVIUM_DB_VERSION = 9;
/** Legacy `nutritionTables` / `nutritionTableRows` stores are not created on fresh installs >= this version. */
export const CULTIVIUM_DB_LEGACY_SUNSET_VERSION = 5;
/** IndexedDB version that removes legacy nutrition table object stores after migration (design.md §11.3). */
export const CULTIVIUM_DB_LEGACY_STORE_DROP_VERSION = 6;

export const NUTRIENT_STORE = "nutrients";
export const FERTILIZER_STORE = "fertilizers";
export const FERTILIZER_COMPOSITION_STORE = "fertilizerCompositions";
export const NUTRITION_TABLE_STORE = "nutritionTables";
export const NUTRITION_TABLE_ROW_STORE = "nutritionTableRows";

export const NUTRIENT_INDEX_NAME_KEY = "byNameKey";
export const NUTRIENT_INDEX_SYMBOL_KEY = "bySymbolKey";

export const FERTILIZER_INDEX_NAME_KEY = "byNameKey";

export const FERTILIZER_COMPOSITION_INDEX_BY_FERTILIZER = "byFertilizerId";
export const FERTILIZER_COMPOSITION_INDEX_BY_NUTRIENT = "byNutrientId";
export const FERTILIZER_COMPOSITION_INDEX_PAIR_KEY = "byFertilizerNutrientPair";

export const NUTRITION_TABLE_ROW_INDEX_BY_TABLE = "byNutritionTableId";
export const NUTRITION_TABLE_ROW_INDEX_BY_FERTILIZER = "byFertilizerId";

export const FERTILIZER_PRICE_STORE = "fertilizerPrices";
export const NUTRITION_PROGRAM_STORE = "nutritionPrograms";
export const WEEK_STORE = "weeks";
export const RECIPE_STORE = "recipes";
export const DOSAGE_STORE = "dosages";
export const DOSAGE_SNAPSHOT_STORE = "dosageSnapshots";

export const FERTILIZER_PRICE_INDEX_BY_FERTILIZER = "byFertilizerId";
export const WEEK_INDEX_BY_PROGRAM = "byProgramId";
export const RECIPE_INDEX_BY_WEEK = "byWeekId";
export const DOSAGE_INDEX_BY_RECIPE = "byRecipeId";
export const DOSAGE_INDEX_BY_FERTILIZER = "byFertilizerId";
export const DOSAGE_SNAPSHOT_INDEX_BY_FERTILIZER = "byFertilizerId";