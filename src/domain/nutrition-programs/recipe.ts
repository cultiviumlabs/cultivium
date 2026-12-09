import { DomainError } from "../shared/domain-error";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import { RecipeErrorCode } from "./nutrition-program-error-codes";
import {
  assertValidRecipeNutrientDeliveryRecords,
  type RecipeNutrientDeliveryRecord,
} from "./nutrient-delivery";

export type Recipe = {
  readonly id: string;
  readonly weekId: string;
  readonly nutrientDeliveries: readonly RecipeNutrientDeliveryRecord[];
};

export type { RecipeNutrientDeliveryRecord } from "./nutrient-delivery";

export type CreateRecipeInput = {
  weekId: string;
};

export type RecipeIdentity = { createId: () => string };

const defaultIdentity: RecipeIdentity = { createId: generateUuidV4 };

function resolveRecipeIdentity(identity: Partial<RecipeIdentity>): RecipeIdentity {
  return { createId: identity.createId ?? defaultIdentity.createId };
}

export function createRecipe(input: CreateRecipeInput, identity: Partial<RecipeIdentity> = {}): Recipe {
  const resolved = resolveRecipeIdentity(identity);
  if (!isUuidV4(input.weekId)) {
    throw new DomainError(RecipeErrorCode.WEEK_ID_INVALID, "Recipe week id must be UUID v4.");
  }
  const recipe: Recipe = {
    id: resolved.createId(),
    weekId: input.weekId,
    nutrientDeliveries: [],
  };
  assertValidRecipeRecord(recipe);
  return recipe;
}

export function assertValidRecipeRecord(recipe: Recipe): void {
  if (!isUuidV4(recipe.id)) {
    throw new DomainError(RecipeErrorCode.ID_INVALID, "Recipe id must be UUID v4.");
  }
  if (!isUuidV4(recipe.weekId)) {
    throw new DomainError(RecipeErrorCode.WEEK_ID_INVALID, "Recipe week id must be UUID v4.");
  }
  if (!Array.isArray(recipe.nutrientDeliveries)) {
    throw new DomainError(
      RecipeErrorCode.NUTRIENT_DELIVERY_INVALID,
      "Recipe nutrientDeliveries must be an array.",
    );
  }
  assertValidRecipeNutrientDeliveryRecords(recipe.nutrientDeliveries);
}

export function withRecipeNutrientDeliveries(
  recipe: Recipe,
  nutrientDeliveries: readonly RecipeNutrientDeliveryRecord[],
): Recipe {
  const updated: Recipe = { ...recipe, nutrientDeliveries: [...nutrientDeliveries] };
  assertValidRecipeRecord(updated);
  return updated;
}

export function assertUniqueRecipePerWeek(weekId: string, recipes: readonly Recipe[]): void {
  if (recipes.some((recipe) => recipe.weekId === weekId)) {
    throw new DomainError(RecipeErrorCode.DUPLICATE_WEEK, "Only one recipe is allowed per week.");
  }
}