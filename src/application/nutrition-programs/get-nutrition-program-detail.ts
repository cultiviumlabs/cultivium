import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import type { Recipe } from "../../domain/nutrition-programs/recipe";
import type { Week } from "../../domain/nutrition-programs/week";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { recomputeAndPersistRecipeNutrientDeliveries } from "./recompute-recipe-nutrient-deliveries";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export type DosageWithSnapshot = {
  readonly dosage: Dosage;
  readonly snapshot: DosageSnapshot;
};

export type ProgramWeekDetail = {
  readonly week: Week;
  readonly recipe: Recipe;
  readonly dosages: readonly DosageWithSnapshot[];
};

export type NutritionProgramDetail = {
  readonly program: NonNullable<Awaited<ReturnType<NutritionProgramDetailContext["programRepository"]["findById"]>>>;
  readonly weeks: readonly ProgramWeekDetail[];
};

export async function getNutritionProgramDetailUseCase(
  programId: string,
  context: NutritionProgramDetailContext,
): Promise<NutritionProgramDetail> {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const weeks = [...(await context.weekRepository.listByProgram(programId))].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );

  const weekDetails: ProgramWeekDetail[] = [];
  for (const week of weeks) {
    let recipe = await context.recipeRepository.findByWeekId(week.id);
    if (recipe === undefined) {
      throw new ApplicationError(
        NutritionProgramApplicationErrorCode.RECIPE_NOT_FOUND,
        "Recipe was not found for this week.",
      );
    }

    const dosages = await context.dosageRepository.listByRecipe(recipe.id);
    if (recipe.nutrientDeliveries.length === 0 && dosages.length > 0) {
      recipe = await recomputeAndPersistRecipeNutrientDeliveries(
        recipe,
        program.referenceVolume,
        context,
      );
    }

    const withSnapshots: DosageWithSnapshot[] = [];
    for (const dosage of [...dosages].sort((a, b) => a.sortOrder - b.sortOrder)) {
      const snapshot = await context.snapshotRepository.findById(dosage.activeSnapshotId);
      if (snapshot === undefined) {
        throw new ApplicationError(
          NutritionProgramApplicationErrorCode.RECIPE_NOT_FOUND,
          "Active dosage snapshot was not found.",
        );
      }
      withSnapshots.push({ dosage, snapshot });
    }

    weekDetails.push({ week, recipe, dosages: withSnapshots });
  }

  return { program, weeks: weekDetails };
}