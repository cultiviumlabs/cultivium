import type { QuantityUnit } from "../../../../domain/dosage-units/quantity-unit";
import type { ReferenceVolumeUnit } from "../../../../domain/dosage-units/reference-volume-unit";

/** IndexedDB shape for legacy `nutritionTables` (migration-only). */
export type LegacyPersistedNutritionTable = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

/** IndexedDB shape for legacy `nutritionTableRows` (migration-only). */
export type LegacyPersistedNutritionTableRow = {
  readonly id: string;
  readonly nutritionTableId: string;
  readonly fertilizerId: string;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly referenceVolume: number;
  readonly referenceVolumeUnit: ReferenceVolumeUnit;
  readonly sortOrder: number;
};

export function toLegacyPersistedNutritionTable(
  record: LegacyPersistedNutritionTable,
): LegacyPersistedNutritionTable {
  return { ...record };
}

export function toLegacyPersistedNutritionTableRow(
  record: LegacyPersistedNutritionTableRow,
): LegacyPersistedNutritionTableRow {
  return { ...record };
}