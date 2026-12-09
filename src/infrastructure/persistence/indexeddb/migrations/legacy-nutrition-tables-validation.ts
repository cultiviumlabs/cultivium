import type { FertilizerComposition } from "../../../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../../../domain/fertilizers/fertilizer";
import type {
  LegacyPersistedNutritionTable,
  LegacyPersistedNutritionTableRow,
} from "./legacy-persisted-nutrition-table";

export type MigrationIssueSeverity = "warning" | "blocking";

export type MigrationIssue = {
  readonly severity: MigrationIssueSeverity;
  readonly code: string;
  readonly message: string;
  readonly nutritionTableId?: string;
  readonly rowId?: string;
};

export type LegacyNutritionTablesValidationInput = {
  readonly tables: readonly LegacyPersistedNutritionTable[];
  readonly rows: readonly LegacyPersistedNutritionTableRow[];
  readonly fertilizersById: ReadonlyMap<string, Fertilizer>;
  readonly compositionsByFertilizerId: ReadonlyMap<string, readonly FertilizerComposition[]>;
};

export function validateLegacyNutritionTables(
  input: LegacyNutritionTablesValidationInput,
): readonly MigrationIssue[] {
  const issues: MigrationIssue[] = [];
  const tableIds = new Set(input.tables.map((table) => table.id));

  for (const table of input.tables) {
    if (table.name.trim().length === 0) {
      issues.push({
        severity: "blocking",
        code: "TABLE_NAME_EMPTY",
        message: `Nutrition table ${table.id} has an empty name.`,
        nutritionTableId: table.id,
      });
    }
  }

  for (const row of input.rows) {
    if (!tableIds.has(row.nutritionTableId)) {
      issues.push({
        severity: "blocking",
        code: "ROW_TABLE_MISSING",
        message: `Row ${row.id} references missing table ${row.nutritionTableId}.`,
        rowId: row.id,
      });
      continue;
    }

    const fertilizer = input.fertilizersById.get(row.fertilizerId);
    if (fertilizer === undefined) {
      issues.push({
        severity: "blocking",
        code: "FERTILIZER_NOT_FOUND",
        message: `Row ${row.id} references missing fertilizer ${row.fertilizerId}.`,
        nutritionTableId: row.nutritionTableId,
        rowId: row.id,
      });
      continue;
    }

    const compositions = input.compositionsByFertilizerId.get(row.fertilizerId) ?? [];
    if (compositions.length === 0) {
      issues.push({
        severity: "blocking",
        code: "COMPOSITION_INVALID",
        message: `Row ${row.id} references fertilizer without valid composition.`,
        nutritionTableId: row.nutritionTableId,
        rowId: row.id,
      });
    }

    if (fertilizer.isArchived) {
      issues.push({
        severity: "warning",
        code: "FERTILIZER_ARCHIVED",
        message: `Row ${row.id} references archived fertilizer ${fertilizer.name}.`,
        nutritionTableId: row.nutritionTableId,
        rowId: row.id,
      });
    }
  }

  return issues;
}

export function hasBlockingMigrationIssues(issues: readonly MigrationIssue[]): boolean {
  return issues.some((issue) => issue.severity === "blocking");
}