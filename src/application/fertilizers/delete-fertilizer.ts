import type { DosageSnapshotRepository } from "../dosage-snapshots/dosage-snapshot-repository";
import type { DosageRepository } from "../dosages/dosage-repository";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerPriceRepository } from "../fertilizer-prices/fertilizer-price-repository";
import { updateNutritionProgramFertilizerDisplayOrder } from "../../domain/nutrition-programs/nutrition-program";
import type { NutritionProgramRepository } from "../nutrition-programs/nutrition-program-repository";
import { recomputeAndPersistRecipeNutrientDeliveries } from "../nutrition-programs/recompute-recipe-nutrient-deliveries";
import type { RecipeRepository } from "../nutrition-programs/recipe-repository";
import type { WeekRepository } from "../nutrition-programs/week-repository";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export type DeleteFertilizerUseCaseContext = FertilizerUseCaseContext & {
  readonly compositionRepository: FertilizerCompositionRepository;
  readonly priceRepository?: FertilizerPriceRepository;
  readonly programRepository: NutritionProgramRepository;
  readonly weekRepository: WeekRepository;
  readonly recipeRepository: RecipeRepository;
  readonly dosageRepository: DosageRepository;
  readonly snapshotRepository: DosageSnapshotRepository;
};

export async function deleteFertilizerUseCase(
  id: string,
  context: DeleteFertilizerUseCaseContext,
): Promise<void> {
  const fertilizer = await context.repository.findById(id);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  const dosages = await context.dosageRepository.listByFertilizer(id);
  const affectedRecipeIds = new Set(dosages.map((dosage) => dosage.recipeId));
  for (const dosage of dosages) {
    await context.dosageRepository.remove(dosage.id);
  }

  const programReferenceVolumeById = new Map<string, number>();
  for (const recipeId of affectedRecipeIds) {
    const recipe = await context.recipeRepository.findById(recipeId);
    if (recipe === undefined) {
      continue;
    }
    const week = await context.weekRepository.findById(recipe.weekId);
    if (week === undefined) {
      continue;
    }
    let referenceVolume = programReferenceVolumeById.get(week.programId);
    if (referenceVolume === undefined) {
      const program = await context.programRepository.findById(week.programId);
      if (program === undefined) {
        continue;
      }
      referenceVolume = program.referenceVolume;
      programReferenceVolumeById.set(week.programId, referenceVolume);
    }
    await recomputeAndPersistRecipeNutrientDeliveries(recipe, referenceVolume, {
      recipeRepository: context.recipeRepository,
      dosageRepository: context.dosageRepository,
      snapshotRepository: context.snapshotRepository,
    });
  }

  const programs = await context.programRepository.list();
  for (const program of programs) {
    if (program.fertilizerDisplayOrderIds?.includes(id) !== true) {
      continue;
    }
    const nextOrder = program.fertilizerDisplayOrderIds.filter((entry) => entry !== id);
    const updated = updateNutritionProgramFertilizerDisplayOrder(program, nextOrder, context.domain);
    if (updated !== program) {
      await context.programRepository.replace(updated);
    }
  }

  const compositions = await context.compositionRepository.findByFertilizerId(id);
  for (const composition of compositions) {
    await context.compositionRepository.remove(composition.id);
  }

  if (context.priceRepository !== undefined) {
    const prices = await context.priceRepository.listByFertilizer(id);
    for (const price of prices) {
      await context.priceRepository.remove(price.id);
    }
  }

  const snapshots = await context.snapshotRepository.listByFertilizerId(id);
  for (const snapshot of snapshots) {
    await context.snapshotRepository.remove(snapshot.id);
  }

  await context.repository.remove(id);
}