import { isUuidV4 } from "../shared/uuid";
import { DomainError } from "../shared/domain-error";
import { RecipeErrorCode } from "./nutrition-program-error-codes";

export type RecipeNutrientDeliveryRecord = {
  readonly nutrientId: string;
  readonly amountMg: number;
};

export function assertValidRecipeNutrientDeliveryRecords(
  deliveries: readonly RecipeNutrientDeliveryRecord[],
): void {
  deliveries.forEach((line, index) => {
    if (!isUuidV4(line.nutrientId)) {
      throw new DomainError(
        RecipeErrorCode.NUTRIENT_DELIVERY_INVALID,
        `Recipe nutrient delivery at index ${index} has an invalid nutrient id.`,
      );
    }
    if (!Number.isFinite(line.amountMg) || line.amountMg < 0) {
      throw new DomainError(
        RecipeErrorCode.NUTRIENT_DELIVERY_INVALID,
        `Recipe nutrient delivery at index ${index} must have a finite non-negative amountMg.`,
      );
    }
  });
}