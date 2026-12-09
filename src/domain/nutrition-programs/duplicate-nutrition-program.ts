import { cloneDosageSnapshotForProgramDuplication } from "../dosage-snapshots/clone-dosage-snapshot";
import type { DosageSnapshot } from "../dosage-snapshots/dosage-snapshot";
import type { DosageSnapshotDependencies } from "../dosage-snapshots/dosage-snapshot";
import { DomainError } from "../shared/domain-error";
import { createDosage, type Dosage, type DosageIdentity } from "./dosage";
import {
  createNutritionProgram,
  type NutritionProgram,
  type NutritionProgramDependencies,
} from "./nutrition-program";
import { NutritionProgramErrorCode } from "./nutrition-program-error-codes";
import { createRecipe, type Recipe, type RecipeIdentity } from "./recipe";
import { createWeek, type Week, type WeekIdentity } from "./week";

export type ProgramWeekDuplicationNode = {
  readonly week: Week;
  readonly recipe: Recipe;
  readonly dosages: readonly { readonly dosage: Dosage; readonly snapshot: DosageSnapshot }[];
};

export type DuplicateNutritionProgramTreeInput = {
  readonly sourceProgram: NutritionProgram;
  readonly weeks: readonly ProgramWeekDuplicationNode[];
  readonly newProgramName: string;
};

export type DuplicatedNutritionProgramTree = {
  readonly program: NutritionProgram;
  readonly weeks: readonly Week[];
  readonly recipes: readonly Recipe[];
  readonly dosages: readonly Dosage[];
  readonly snapshots: readonly DosageSnapshot[];
};

export type DuplicateNutritionProgramDependencies = NutritionProgramDependencies &
  DosageSnapshotDependencies &
  WeekIdentity &
  RecipeIdentity &
  DosageIdentity;

export function duplicateNutritionProgramTree(
  input: DuplicateNutritionProgramTreeInput,
  dependencies: Partial<DuplicateNutritionProgramDependencies> = {},
): DuplicatedNutritionProgramTree {
  const name = input.newProgramName.trim();
  if (name.length === 0) {
    throw new DomainError(NutritionProgramErrorCode.NAME_REQUIRED, "Nutrition program name is required.");
  }

  const program = createNutritionProgram(
    {
      name,
      description: input.sourceProgram.description ?? null,
      referenceVolume: input.sourceProgram.referenceVolume,
      referenceVolumeUnit: input.sourceProgram.referenceVolumeUnit,
      fertilizerDisplayOrderIds: input.sourceProgram.fertilizerDisplayOrderIds,
    },
    dependencies,
  );

  const weeks: Week[] = [];
  const recipes: Recipe[] = [];
  const dosages: Dosage[] = [];
  const snapshots: DosageSnapshot[] = [];

  const sortedWeeks = [...input.weeks].sort((left, right) => left.week.sortOrder - right.week.sortOrder);

  for (const node of sortedWeeks) {
    if (node.week.programId !== input.sourceProgram.id) {
      throw new DomainError(
        NutritionProgramErrorCode.ID_INVALID,
        "Week program id does not match the source program.",
      );
    }

    const week = createWeek(
      {
        programId: program.id,
        sortOrder: node.week.sortOrder,
        label: node.week.label,
      },
      dependencies,
    );
    weeks.push(week);

    const recipe = createRecipe({ weekId: week.id }, dependencies);
    recipes.push(recipe);

    for (const { dosage, snapshot } of node.dosages) {
      if (dosage.recipeId !== node.recipe.id) {
        throw new DomainError(
          NutritionProgramErrorCode.ID_INVALID,
          "Dosage recipe id does not match the source recipe.",
        );
      }
      if (snapshot.id !== dosage.activeSnapshotId) {
        throw new DomainError(
          NutritionProgramErrorCode.ID_INVALID,
          "Active snapshot id does not match the provided snapshot.",
        );
      }

      const clonedSnapshot = cloneDosageSnapshotForProgramDuplication(snapshot, dependencies);
      snapshots.push(clonedSnapshot);

      const clonedDosage = createDosage(
        {
          recipeId: recipe.id,
          fertilizerId: dosage.fertilizerId,
          activeSnapshotId: clonedSnapshot.id,
          quantity: dosage.quantity,
          quantityUnit: dosage.quantityUnit,
          sortOrder: dosage.sortOrder,
        },
        dependencies,
      );
      dosages.push(clonedDosage);
    }
  }

  return { program, weeks, recipes, dosages, snapshots };
}