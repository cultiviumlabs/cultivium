import { symbolsMatch } from "../../domain/shared/text";
import { parseFiniteNumberInput, type NutrientCompositionFormRow } from "./new-fertilizer-form-model";

const PRIMARY_MACRONUTRIENT_SYMBOLS = ["N", "P", "K", "Ca", "Mg"] as const;

export function isPrimaryMacronutrientSymbol(nutrientSymbol: string): boolean {
  return PRIMARY_MACRONUTRIENT_SYMBOLS.some((entry) => symbolsMatch(nutrientSymbol, entry));
}

export function splitNutrientCompositionRows(rows: readonly NutrientCompositionFormRow[]): {
  readonly primaryNutrientRows: readonly NutrientCompositionFormRow[];
  readonly secondaryNutrientRows: readonly NutrientCompositionFormRow[];
} {
  const primaryNutrientRows: NutrientCompositionFormRow[] = [];
  const secondaryNutrientRows: NutrientCompositionFormRow[] = [];

  for (const row of rows) {
    if (isPrimaryMacronutrientSymbol(row.nutrientSymbol)) {
      primaryNutrientRows.push(row);
    } else {
      secondaryNutrientRows.push(row);
    }
  }

  return { primaryNutrientRows, secondaryNutrientRows };
}

/** Sum declared percents that parse as finite numbers in (0, 100]. */
export function sumValidNutrientPercents(rows: readonly NutrientCompositionFormRow[]): number {
  let total = 0;
  for (const row of rows) {
    const parsed = parseFiniteNumberInput(row.percent);
    if (parsed === undefined || parsed <= 0 || parsed > 100) {
      continue;
    }
    total += parsed;
  }
  return total;
}

export function isPhosphorusSymbol(nutrientSymbol: string): boolean {
  return symbolsMatch(nutrientSymbol, "P");
}

export function isPotassiumSymbol(nutrientSymbol: string): boolean {
  return symbolsMatch(nutrientSymbol, "K");
}