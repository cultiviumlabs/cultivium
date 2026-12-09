import { describe, expect, it } from "vitest";
import { createRecipe, withRecipeNutrientDeliveries } from "./recipe";

const domain = {
  createId: () => "00000000-0000-4000-8000-000000000001",
};

describe("recipe nutrient deliveries", () => {
  it("starts with empty deliveries", () => {
    const recipe = createRecipe(
      { weekId: "00000000-0000-4000-8000-000000000002" },
      domain,
    );
    expect(recipe.nutrientDeliveries).toEqual([]);
  });

  it("rejects negative amountMg", () => {
    const recipe = createRecipe(
      { weekId: "00000000-0000-4000-8000-000000000002" },
      domain,
    );
    expect(() =>
      withRecipeNutrientDeliveries(recipe, [
        { nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", amountMg: -1 },
      ]),
    ).toThrow();
  });
});