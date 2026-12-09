import { buildDosageSnapshot } from "../../../../domain/dosage-snapshots/build-dosage-snapshot";
import { DomainError } from "../../../../domain/shared/domain-error";
import { toCivilDateString } from "../../../../domain/fertilizer-prices/civil-date";
import { resolveVigentePriceOnDate } from "../../../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerPrice } from "../../../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerComposition } from "../../../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../../../domain/fertilizers/fertilizer";
import { createDosage } from "../../../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../../../domain/nutrition-programs/recipe";
import {
  DEFAULT_PROGRAM_REFERENCE_VOLUME,
  DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
} from "../../../../domain/nutrition-programs/program-defaults";
import { createWeek, MIGRATION_WEEK_LABEL } from "../../../../domain/nutrition-programs/week";
import type {
  LegacyPersistedNutritionTable,
  LegacyPersistedNutritionTableRow,
} from "./legacy-persisted-nutrition-table";
import { isUuidV4 } from "../../../../domain/shared/uuid";
import {
  hasBlockingMigrationIssues,
  validateLegacyNutritionTables,
  type MigrationIssue,
} from "./legacy-nutrition-tables-validation";

export type P1MigrationBundle = {
  readonly programs: ReturnType<typeof createNutritionProgram>[];
  readonly weeks: ReturnType<typeof createWeek>[];
  readonly recipes: ReturnType<typeof createRecipe>[];
  readonly dosages: ReturnType<typeof createDosage>[];
  readonly snapshots: ReturnType<typeof buildDosageSnapshot>[];
};

export type LegacyToP1MigrationInput = {
  readonly tables: readonly LegacyPersistedNutritionTable[];
  readonly rows: readonly LegacyPersistedNutritionTableRow[];
  readonly fertilizersById: ReadonlyMap<string, Fertilizer>;
  readonly compositionsByFertilizerId: ReadonlyMap<string, readonly FertilizerComposition[]>;
  readonly prices: readonly FertilizerPrice[];
  readonly migrationInstant: Date;
  readonly createId: () => string;
};

export type LegacyToP1MigrationResult =
  | { readonly ok: false; readonly issues: readonly MigrationIssue[] }
  | { readonly ok: true; readonly bundle: P1MigrationBundle; readonly warnings: readonly MigrationIssue[] };

function sortRows(rows: readonly LegacyPersistedNutritionTableRow[]): LegacyPersistedNutritionTableRow[] {
  return [...rows].sort((left, right) => left.sortOrder - right.sortOrder);
}

export function migrateLegacyNutritionTablesToP1(
  input: LegacyToP1MigrationInput,
): LegacyToP1MigrationResult {
  const issues = validateLegacyNutritionTables({
    tables: input.tables,
    rows: input.rows,
    fertilizersById: input.fertilizersById,
    compositionsByFertilizerId: input.compositionsByFertilizerId,
  });

  if (hasBlockingMigrationIssues(issues)) {
    return { ok: false, issues };
  }

  const warnings = issues.filter((issue) => issue.severity === "warning");
  const civilDate = toCivilDateString(input.migrationInstant);
  const domain = { createId: input.createId, now: () => input.migrationInstant };

  const programs: P1MigrationBundle["programs"] = [];
  const weeks: P1MigrationBundle["weeks"] = [];
  const recipes: P1MigrationBundle["recipes"] = [];
  const dosages: P1MigrationBundle["dosages"] = [];
  const snapshots: P1MigrationBundle["snapshots"] = [];

  for (const table of input.tables) {
    const tableRows = sortRows(input.rows.filter((row) => row.nutritionTableId === table.id));
    const programReferenceVolume =
      tableRows.find((row) => Number.isFinite(row.referenceVolume) && row.referenceVolume > 0)
        ?.referenceVolume ?? DEFAULT_PROGRAM_REFERENCE_VOLUME;

    const program = createNutritionProgram(
      {
        id: isUuidV4(table.id) ? table.id : undefined,
        name: table.name,
        description: table.description ?? null,
        referenceVolume: programReferenceVolume,
        referenceVolumeUnit: DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
        createdAt: table.createdAt,
        updatedAt: table.updatedAt,
      },
      domain,
    );
    programs.push(program);

    const week = createWeek(
      {
        programId: program.id,
        sortOrder: 1,
        label: MIGRATION_WEEK_LABEL,
      },
      domain,
    );
    weeks.push(week);

    const recipe = createRecipe({ weekId: week.id }, domain);
    recipes.push(recipe);

    for (const row of tableRows) {
      const fertilizer = input.fertilizersById.get(row.fertilizerId)!;
      const compositions = input.compositionsByFertilizerId.get(row.fertilizerId) ?? [];
      const vigentePrice = resolveVigentePriceOnDate(input.prices, row.fertilizerId, civilDate);

      let snapshot;
      try {
        snapshot = buildDosageSnapshot(
          {
            fertilizer,
            compositions,
            snapshotOrigin: "SCHEMA_MIGRATION",
            quantity: row.quantity,
            quantityUnit: row.quantityUnit,
            referenceVolume: programReferenceVolume,
            referenceVolumeUnit: DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
            vigentePrice,
            captureInstant: input.migrationInstant,
          },
          domain,
        );
      } catch (cause) {
        const message =
          cause instanceof DomainError
            ? cause.message
            : "Failed to build synthetic migration snapshot.";
        return {
          ok: false,
          issues: [
            ...issues,
            {
              severity: "blocking" as const,
              code: "SNAPSHOT_BUILD_FAILED",
              message,
              nutritionTableId: row.nutritionTableId,
              rowId: row.id,
            },
          ],
        };
      }
      snapshots.push(snapshot);

      dosages.push(
        createDosage(
          {
            recipeId: recipe.id,
            fertilizerId: row.fertilizerId,
            activeSnapshotId: snapshot.id,
            quantity: row.quantity,
            quantityUnit: row.quantityUnit,
            sortOrder: row.sortOrder,
          },
          domain,
        ),
      );
    }
  }

  return {
    ok: true,
    bundle: { programs, weeks, recipes, dosages, snapshots },
    warnings,
  };
}