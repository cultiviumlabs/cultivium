import type { DosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { DosageSnapshotRepository } from "../dosage-snapshots/dosage-snapshot-repository";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerPriceRepository } from "../fertilizer-prices/fertilizer-price-repository";
import type { FertilizerRepository } from "../fertilizers/fertilizer-repository";
import type { NutritionProgramRepository } from "../nutrition-programs/nutrition-program-repository";
import type { RecipeRepository } from "../nutrition-programs/recipe-repository";
import type { WeekRepository } from "../nutrition-programs/week-repository";
import type { DosageRepository } from "./dosage-repository";
import { toCivilDateString } from "../../domain/fertilizer-prices/civil-date";
import { resolveVigentePriceOnDate } from "../../domain/fertilizer-prices/fertilizer-price";

export type DosageUseCaseContext = {
  dosageRepository: DosageRepository;
  snapshotRepository: DosageSnapshotRepository;
  recipeRepository: RecipeRepository;
  weekRepository: WeekRepository;
  programRepository: NutritionProgramRepository;
  fertilizerRepository: FertilizerRepository;
  compositionRepository: FertilizerCompositionRepository;
  priceRepository: FertilizerPriceRepository;
  snapshotDomain: Partial<DosageSnapshotDependencies>;
};

export async function loadCompositionsForFertilizer(
  context: Pick<DosageUseCaseContext, "compositionRepository">,
  fertilizerId: string,
) {
  return context.compositionRepository.findByFertilizerId(fertilizerId);
}

export async function resolveVigentePriceForCapture(
  context: Pick<DosageUseCaseContext, "priceRepository" | "snapshotDomain">,
  fertilizerId: string,
) {
  const now = context.snapshotDomain.now?.() ?? new Date();
  const civilDate = toCivilDateString(now);
  const prices = await context.priceRepository.listByFertilizer(fertilizerId);
  return resolveVigentePriceOnDate(prices, fertilizerId, civilDate);
}