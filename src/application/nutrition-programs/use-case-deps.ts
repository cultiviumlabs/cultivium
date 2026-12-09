import type { DosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { DosageSnapshotRepository } from "../dosage-snapshots/dosage-snapshot-repository";
import type { FertilizerCompositionRepository } from "../fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerPriceRepository } from "../fertilizer-prices/fertilizer-price-repository";
import type { FertilizerRepository } from "../fertilizers/fertilizer-repository";
import type { DosageRepository } from "../dosages/dosage-repository";
import type { NutritionProgramDependencies } from "../../domain/nutrition-programs/nutrition-program";
import type { WeekIdentity } from "../../domain/nutrition-programs/week";
import type { RecipeIdentity } from "../../domain/nutrition-programs/recipe";
import type { NutritionProgramRepository } from "./nutrition-program-repository";
import type { RecipeRepository } from "./recipe-repository";
import type { WeekRepository } from "./week-repository";

export type NutritionProgramDomain = Partial<NutritionProgramDependencies> &
  Partial<WeekIdentity> &
  Partial<RecipeIdentity>;

export type NutritionProgramUseCaseContext = {
  programRepository: NutritionProgramRepository;
  weekRepository: WeekRepository;
  recipeRepository: RecipeRepository;
  domain: NutritionProgramDomain;
};

export type NutritionProgramDetailContext = NutritionProgramUseCaseContext & {
  dosageRepository: DosageRepository;
  snapshotRepository: DosageSnapshotRepository;
  fertilizerRepository: FertilizerRepository;
  compositionRepository: FertilizerCompositionRepository;
  priceRepository: FertilizerPriceRepository;
  snapshotDomain: Partial<DosageSnapshotDependencies>;
};