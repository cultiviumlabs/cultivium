import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import {
  aggregateRecipeNutrientDeliveries,
  dosageSnapshotToDeliveryInput,
} from "../../domain/recipe-nutrient-delivery";
import {
  withRecipeNutrientDeliveries,
  type Recipe,
  type RecipeNutrientDeliveryRecord,
} from "../../domain/nutrition-programs/recipe";
import type { RecipeRepository } from "./recipe-repository";
import type { DosageRepository } from "../dosages/dosage-repository";
import type { DosageSnapshotRepository } from "../dosage-snapshots/dosage-snapshot-repository";

export type RecomputeRecipeNutrientDeliveriesContext = {
  readonly recipeRepository: RecipeRepository;
  readonly dosageRepository: DosageRepository;
  readonly snapshotRepository: DosageSnapshotRepository;
};

export async function buildRecipeDeliveryRecords(
  referenceVolume: number,
  recipeId: string,
  context: Pick<
    RecomputeRecipeNutrientDeliveriesContext,
    "dosageRepository" | "snapshotRepository"
  >,
): Promise<readonly RecipeNutrientDeliveryRecord[]> {
  const dosages = await context.dosageRepository.listByRecipe(recipeId);
  const inputs = [];
  for (const dosage of dosages) {
    const snapshot = await context.snapshotRepository.findById(dosage.activeSnapshotId);
    if (snapshot === undefined) {
      continue;
    }
    const deliveryInput = dosageSnapshotToDeliveryInput(dosage, snapshot);
    if (deliveryInput !== undefined) {
      inputs.push(deliveryInput);
    }
  }
  const { deliveries } = aggregateRecipeNutrientDeliveries(referenceVolume, inputs);
  return deliveries;
}

export async function recomputeAndPersistRecipeNutrientDeliveries(
  recipe: Recipe,
  referenceVolume: number,
  context: RecomputeRecipeNutrientDeliveriesContext,
): Promise<Recipe> {
  const deliveries = await buildRecipeDeliveryRecords(referenceVolume, recipe.id, context);
  const updated = withRecipeNutrientDeliveries(recipe, deliveries);
  await context.recipeRepository.update(updated);
  return updated;
}

export async function recomputeProgramRecipeDeliveries(
  programId: string,
  referenceVolume: number,
  context: RecomputeRecipeNutrientDeliveriesContext & {
    readonly weekRepository: { listByProgram(id: string): Promise<readonly { id: string }[]> };
    readonly recipeRepository: RecipeRepository;
  },
): Promise<void> {
  const weeks = await context.weekRepository.listByProgram(programId);
  for (const week of weeks) {
    const recipe = await context.recipeRepository.findByWeekId(week.id);
    if (recipe === undefined) {
      continue;
    }
    await recomputeAndPersistRecipeNutrientDeliveries(recipe, referenceVolume, context);
  }
}