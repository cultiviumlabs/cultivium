import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import {
  FertilizerNewDosageIneligibility,
  getFertilizerNewDosageIneligibility,
} from "../../domain/fertilizers/fertilizer-new-dosage-eligibility";
import { isQuantityUnit } from "../../domain/dosage-units/quantity-unit";
import { DomainError } from "../../domain/shared/domain-error";
import { createDosage, type CreateDosageInput } from "../../domain/nutrition-programs/dosage";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { ApplicationError } from "../shared/application-error";
import { DosageApplicationErrorCode } from "./dosage-errors";
import {
  loadCompositionsForFertilizer,
  resolveVigentePriceForCapture,
  type DosageUseCaseContext,
} from "./use-case-deps";
import { resolveProgramForRecipe } from "./resolve-program-for-recipe";

export type AddDosageInput = Omit<CreateDosageInput, "activeSnapshotId">;

export async function addDosageUseCase(input: AddDosageInput, context: DosageUseCaseContext) {
  const program = await resolveProgramForRecipe(input.recipeId, context);

  const fertilizer = await context.fertilizerRepository.findById(input.fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      DosageApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }
  const compositions = await loadCompositionsForFertilizer(context, fertilizer.id);
  const ineligibility = getFertilizerNewDosageIneligibility(fertilizer, compositions.length);
  if (ineligibility === FertilizerNewDosageIneligibility.ARCHIVED) {
    throw new ApplicationError(
      DosageApplicationErrorCode.FERTILIZER_ARCHIVED,
      "Archived fertilizers cannot be used in new dosages.",
    );
  }
  if (ineligibility === FertilizerNewDosageIneligibility.COMPOSITION_REQUIRED) {
    throw new ApplicationError(
      DosageApplicationErrorCode.COMPOSITION_REQUIRED,
      "Fertilizer must have at least one valid composition entry before adding a dosage.",
    );
  }
  if (ineligibility === FertilizerNewDosageIneligibility.PACKAGE_PHYSICS_INCOMPLETE) {
    throw new ApplicationError(
      DosageApplicationErrorCode.PACKAGE_PHYSICS_INCOMPLETE,
      "Complete package quantity and net weight before adding a dosage.",
    );
  }

  const vigentePrice = await resolveVigentePriceForCapture(context, fertilizer.id);
  if (!isQuantityUnit(input.quantityUnit)) {
    throw new ApplicationError(
      DosageApplicationErrorCode.SNAPSHOT_BUILD_FAILED,
      "Dosage quantity unit must be G or mL.",
    );
  }

  let snapshot;
  try {
    snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions,
        snapshotOrigin: "USER_CREATION",
        quantity: input.quantity,
        quantityUnit: input.quantityUnit,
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

  const dosageIdentity = resolveDosageSnapshotDependencies(context.snapshotDomain);
  const dosage = createDosage(
    {
      ...input,
      activeSnapshotId: snapshot.id,
    },
    { createId: dosageIdentity.createId },
  );

  await context.snapshotRepository.insert(snapshot);
  await context.dosageRepository.insert(dosage);

  return { dosage, snapshot };
}