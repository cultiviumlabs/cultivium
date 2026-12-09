import { collapseWhitespace, persistChemicalSymbol } from "../../../domain/shared/text";
import type { Nutrient } from "../../../domain/nutrients/nutrient";

export type PersistedNutrientRecord = Nutrient & {
  readonly nameKey: string;
  readonly symbolKey: string;
};

export function normalizeNutrientNameKey(name: string): string {
  return collapseWhitespace(name).toLocaleLowerCase("pt-BR");
}

export function normalizeNutrientSymbolKey(symbol: string): string {
  return persistChemicalSymbol(symbol).toLowerCase();
}

export function toPersistedNutrientRecord(nutrient: Nutrient): PersistedNutrientRecord {
  return {
    ...nutrient,
    nameKey: normalizeNutrientNameKey(nutrient.name),
    symbolKey: normalizeNutrientSymbolKey(nutrient.symbol),
  };
}

export function toNutrient(record: PersistedNutrientRecord): Nutrient {
  const { nameKey: _nameKey, symbolKey: _symbolKey, ...nutrient } = record;
  return nutrient;
}