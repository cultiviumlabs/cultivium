import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { DomainError } from "../../domain/shared/domain-error";
import { replaceDosageFertilizer } from "../../domain/nutrition-programs/dosage";
import { ApplicationError } from "../shared/application-error";
import { DosageApplicationErrorCode } from "./dosage-errors";
import {
  loadCompositionsForFertilizer,
  resolveVigentePriceForCapture,
  type DosageUseCaseContext,
} from "./use-case-deps";
import { recomputeAndPersistRecipeNutrientDeliveries } from "../nutrition-programs/recompute-recipe-nutrient-deliveries";
import { resolveProgramForRecipe } from "./resolve-program-for-recipe";

export async function replaceDosageFertilizerUseCase(
  dosageId: string,
  replacementFertilizerId: string,
  context: DosageUseCaseContext,
) {
  const current = await context.dosageRepository.findById(dosageId);
  if (current === undefined) {
    throw new ApplicationError(DosageApplicationErrorCode.DOSAGE_NOT_FOUND, "Dosage was not found.");
  }
  if (current.fertilizerId === replacementFertilizerId) {
    throw new ApplicationError(
      DosageApplicationErrorCode.NO_EFFECTIVE_CHANGE,
      "Replacement fertilizer matches the current dosage fertilizer.",
    );
  }

  const fertilizer = await context.fertilizerRepository.findById(replacementFertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      DosageApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }
  if (fertilizer.isArchived) {
    throw new ApplicationError(
      DosageApplicationErrorCode.FERTILIZER_ARCHIVED,
      "Archived fertilizers cannot be used in new dosages.",
    );
  }

  const compositions = await loadCompositionsForFertilizer(context, fertilizer.id);
  if (compositions.length === 0) {
    throw new ApplicationError(
      DosageApplicationErrorCode.COMPOSITION_REQUIRED,
      "Fertilizer must have at least one valid composition entry before replacing a dosage fertilizer.",
    );
  }

  const program = await resolveProgramForRecipe(current.recipeId, context);
  const vigentePrice = await resolveVigentePriceForCapture(context, fertilizer.id);

  let snapshot;
  try {
    snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions,
        snapshotOrigin: "FERTILIZER_REPLACEMENT",
        quantity: current.quantity,
        quantityUnit: current.quantityUnit,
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

  const dosage = replaceDosageFertilizer(current, fertilizer.id, snapshot.id);

  await context.snapshotRepository.insert(snapshot);
  await context.dosageRepository.replace(dosage);

  const recipe = await context.recipeRepository.findById(dosage.recipeId);
  if (recipe !== undefined) {
    await recomputeAndPersistRecipeNutrientDeliveries(recipe, program.referenceVolume, context);
  }

  return { dosage, snapshot };
}