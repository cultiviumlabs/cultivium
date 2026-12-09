import { describe, expect, it } from "vitest";
import {
  buildCreateNutrientInput,
  emptyNutrientFormState,
  previewAtomicMassForSymbol,
  validateNutrientCreateForm,
  validateNutrientEditForm,
} from "./nutrient-form-model";

describe("nutrient-form-model", () => {
  it("requires name and a known symbol on create", () => {
    expect(validateNutrientCreateForm(emptyNutrientFormState)).toMatchObject({
      name: expect.any(String),
      symbol: expect.any(String),
    });

    const valid = validateNutrientCreateForm({
      ...emptyNutrientFormState,
      name: "Boron",
      symbol: "B",
    });
    expect(Object.keys(valid)).toHaveLength(0);
    expect(previewAtomicMassForSymbol("B")).toBeGreaterThan(0);
  });

  it("builds create input with optional description omitted when blank", () => {
    expect(
      buildCreateNutrientInput({
        ...emptyNutrientFormState,
        name: " Boron ",
        symbol: "b",
        category: "micronutriente",
        description: "   ",
      }),
    ).toEqual({
      name: " Boron ",
      symbol: "b",
      category: "micronutriente",
      description: null,
    });
  });

  it("validates edit form without symbol checks", () => {
    expect(
      validateNutrientEditForm({
        ...emptyNutrientFormState,
        name: "Iron",
        symbol: "",
        category: "micronutriente",
      }),
    ).toEqual({});
  });
});