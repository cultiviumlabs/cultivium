import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { DomainError } from "../../domain/shared/domain-error";
import { attachActiveSnapshot } from "../../domain/nutrition-programs/dosage";
import { updateNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { loadCompositionsForFertilizer } from "../dosages/use-case-deps";
import { resolveVigentePriceForCapture } from "../dosages/use-case-deps";
import { ApplicationError } from "../shared/application-error";
import { DosageApplicationErrorCode } from "../dosages/dosage-errors";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { recomputeProgramRecipeDeliveries } from "./recompute-recipe-nutrient-deliveries";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function updateProgramReferenceVolumeUseCase(
  programId: string,
  referenceVolume: number,
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const updatedProgram = updateNutritionProgram(
    program,
    { referenceVolume, referenceVolumeUnit: "L" },
    context.domain,
  );

  if (updatedProgram.referenceVolume === program.referenceVolume) {
    return updatedProgram;
  }

  await context.programRepository.replace(updatedProgram);

  const weeks = await context.weekRepository.listByProgram(programId);
  const dosageContext = {
    dosageRepository: context.dosageRepository,
    snapshotRepository: context.snapshotRepository,
    recipeRepository: context.recipeRepository,
    weekRepository: context.weekRepository,
    programRepository: context.programRepository,
    fertilizerRepository: context.fertilizerRepository,
    compositionRepository: context.compositionRepository,
    priceRepository: context.priceRepository,
    snapshotDomain: context.snapshotDomain,
  };

  for (const week of weeks) {
    const recipe = await context.recipeRepository.findByWeekId(week.id);
    if (recipe === undefined) {
      continue;
    }
    const dosages = await context.dosageRepository.listByRecipe(recipe.id);
    for (const dosage of dosages) {
      const fertilizer = await context.fertilizerRepository.findById(dosage.fertilizerId);
      if (fertilizer === undefined) {
        continue;
      }
      const compositions = await loadCompositionsForFertilizer(dosageContext, fertilizer.id);
      if (compositions.length === 0) {
        continue;
      }
      const vigentePrice = await resolveVigentePriceForCapture(dosageContext, fertilizer.id);

      let snapshot;
      try {
        snapshot = buildDosageSnapshot(
          {
            fertilizer,
            compositions,
            snapshotOrigin: "USER_REVISION",
            quantity: dosage.quantity,
            quantityUnit: dosage.quantityUnit,
            referenceVolume: updatedProgram.referenceVolume,
            referenceVolumeUnit: updatedProgram.referenceVolumeUnit,
            vigentePrice,
          },
          context.snapshotDomain,
        );
      } catch (cause) {
        const message =
          cause instanceof DomainError ? cause.message : "Could not build dosage snapshot.";
        throw new ApplicationError(DosageApplicationErrorCode.SNAPSHOT_BUILD_FAILED, message);
      }

      const nextDosage = attachActiveSnapshot(dosage, snapshot.id);
      await context.snapshotRepository.insert(snapshot);
      await context.dosageRepository.replace(nextDosage);
    }
  }

  await recomputeProgramRecipeDeliveries(programId, updatedProgram.referenceVolume, context);

  return updatedProgram;
}