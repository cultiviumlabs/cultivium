import { isFertilizerPackagePhysicsComplete } from "../../domain/fertilizers/fertilizer";
import { resolveFertilizerPlanningQuantityUnit } from "../../domain/fertilizers/fertilizer-planning-quantity-unit";
import { nextDosageSortOrderInRecipe } from "../../domain/nutrition-programs/dosage-sort-order";
import { addDosageUseCase } from "../dosages/add-dosage";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { recomputeProgramRecipeDeliveries } from "./recompute-recipe-nutrient-deliveries";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export async function addFertilizerToProgramUseCase(
  programId: string,
  fertilizerId: string,
  context: NutritionProgramDetailContext,
) {
  const program = await context.programRepository.findById(programId);
  if (program === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Nutrition program was not found.",
    );
  }

  const fertilizer = await context.fertilizerRepository.findById(fertilizerId);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_NOT_FOUND,
      "Fertilizer was not found.",
    );
  }
  if (fertilizer.isArchived) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_ARCHIVED,
      "Archived fertilizers cannot be added to a program.",
    );
  }

  const compositions = await context.compositionRepository.findByFertilizerId(fertilizerId);
  if (compositions.length === 0) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_COMPOSITION_REQUIRED,
      "Fertilizer must have at least one valid composition entry before adding it to a program.",
    );
  }
  if (!isFertilizerPackagePhysicsComplete(fertilizer)) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FERTILIZER_PACKAGE_PHYSICS_REQUIRED,
      "Complete package quantity and net weight before adding this fertilizer to a program.",
    );
  }

  const weeks = await context.weekRepository.listByProgram(programId);
  const quantityUnit = resolveFertilizerPlanningQuantityUnit(fertilizer);

  for (const week of weeks) {
    const recipe = await context.recipeRepository.findByWeekId(week.id);
    if (recipe === undefined) {
      throw new ApplicationError(
        NutritionProgramApplicationErrorCode.RECIPE_NOT_FOUND,
        "Recipe was not found for this week.",
      );
    }
    const dosages = await context.dosageRepository.listByRecipe(recipe.id);
    if (dosages.some((dosage) => dosage.fertilizerId === fertilizerId)) {
      throw new ApplicationError(
        NutritionProgramApplicationErrorCode.FERTILIZER_ALREADY_IN_PROGRAM,
        "This fertilizer is already part of the program.",
      );
    }
  }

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
    const dosagesInRecipe = await context.dosageRepository.listByRecipe(recipe.id);
    await addDosageUseCase(
      {
        recipeId: recipe.id,
        fertilizerId,
        quantity: 0,
        quantityUnit,
        sortOrder: nextDosageSortOrderInRecipe(dosagesInRecipe),
      },
      dosageContext,
    );
  }

  await recomputeProgramRecipeDeliveries(programId, program.referenceVolume, context);

  return { fertilizerId, quantityUnit };
}