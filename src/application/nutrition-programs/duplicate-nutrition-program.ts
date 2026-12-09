import { duplicateNutritionProgramTree } from "../../domain/nutrition-programs/duplicate-nutrition-program";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { ApplicationError } from "../shared/application-error";
import { getNutritionProgramDetailUseCase } from "./get-nutrition-program-detail";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function duplicateNutritionProgramUseCase(
  programId: string,
  newProgramName: string,
  context: NutritionProgramDetailContext,
) {
  const detail = await getNutritionProgramDetailUseCase(programId, context);
  const dependencies = resolveDosageSnapshotDependencies(context.snapshotDomain);

  const duplicated = duplicateNutritionProgramTree(
    {
      sourceProgram: detail.program,
      newProgramName,
      weeks: detail.weeks.map((entry) => ({
        week: entry.week,
        recipe: entry.recipe,
        dosages: entry.dosages,
      })),
    },
    { ...dependencies, ...context.domain },
  );

  await context.programRepository.insert(duplicated.program);
  for (const week of duplicated.weeks) {
    await context.weekRepository.insert(week);
  }
  for (const recipe of duplicated.recipes) {
    await context.recipeRepository.insert(recipe);
  }
  for (const snapshot of duplicated.snapshots) {
    await context.snapshotRepository.insert(snapshot);
  }
  for (const dosage of duplicated.dosages) {
    await context.dosageRepository.insert(dosage);
  }

  const created = await context.programRepository.findById(duplicated.program.id);
  if (created === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Duplicated nutrition program could not be loaded.",
    );
  }

  return created;
}