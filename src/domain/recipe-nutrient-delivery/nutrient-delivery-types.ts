export type RecipeNutrientDelivery = {
  readonly nutrientId: string;
  readonly amountMg: number;
};

export type RecipeNutrientDeliveryResult = {
  readonly deliveries: readonly RecipeNutrientDelivery[];
  readonly unavailableNutrientIds: readonly string[];
};