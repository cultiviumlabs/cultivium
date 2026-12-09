import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { DomainError } from "../../domain/shared/domain-error";
import {
  attachActiveSnapshot,
  hasDosageApplicationChange,
  updateDosageApplication,
  type UpdateDosageApplicationInput,
} from "../../domain/nutrition-programs/dosage";
import { ApplicationError } from "../shared/application-error";
import { DosageApplicationErrorCode } from "./dosage-errors";
import {
  loadCompositionsForFertilizer,
  resolveVigentePriceForCapture,
  type DosageUseCaseContext,
} from "./use-case-deps";
import { recomputeAndPersistRecipeNutrientDeliveries } from "../nutrition-programs/recompute-recipe-nutrient-deliveries";
import { resolveProgramForRecipe } from "./resolve-program-for-recipe";

export async function reviseDosageApplicationUseCase(
  dosageId: string,
  patch: UpdateDosageApplicationInput,
  context: DosageUseCaseContext,
) {
  const current = await context.dosageRepository.findById(dosageId);
  if (current === undefined) {
    throw new ApplicationError(DosageApplicationErrorCode.DOSAGE_NOT_FOUND, "Dosage was not found.");
  }

  const nextApplication = updateDosageApplication(current, patch);
  if (!hasDosageApplicationChange(current, nextApplication)) {
    throw new ApplicationError(
      DosageApplicationErrorCode.NO_EFFECTIVE_CHANGE,
      "No effective application change was provided.",
    );
  }

  const program = await resolveProgramForRecipe(current.recipeId, context);

  const fertilizer = await context.fertilizerRepository.findById(nextApplication.fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      DosageApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const compositions = await loadCompositionsForFertilizer(context, fertilizer.id);
  if (compositions.length === 0) {
    throw new ApplicationError(
      DosageApplicationErrorCode.COMPOSITION_REQUIRED,
      "Fertilizer must have at least one valid composition entry.",
    );
  }

  const vigentePrice = await resolveVigentePriceForCapture(context, fertilizer.id);

  let snapshot;
  try {
    snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions,
        snapshotOrigin: "USER_REVISION",
        quantity: nextApplication.quantity,
        quantityUnit: nextApplication.quantityUnit,
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
        vigentePrice,
      },
      context.snapshotDomain,
    );
  } catch (cause) {
    const message =
      cause instanceof DomainError ? cause.message : "Could not build dosage snapshot.";
    throw new ApplicationError(DosageApplicationErrorCode.SNAPSHOT_BUILD_FAILED, message);
  }

  const dosage = attachActiveSnapshot(nextApplication, snapshot.id);

  await context.snapshotRepository.insert(snapshot);
  await context.dosageRepository.replace(dosage);

  const recipe = await context.recipeRepository.findById(dosage.recipeId);
  if (recipe !== undefined) {
    await recomputeAndPersistRecipeNutrientDeliveries(recipe, program.referenceVolume, context);
  }

  return { dosage, snapshot };
}