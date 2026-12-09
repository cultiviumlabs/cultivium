import { describe, expect, it } from "vitest";
import { ApplicationError } from "../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../application/fertilizers/fertilizer-errors";
import { FertilizerCompositionApplicationErrorCode } from "../../application/fertilizer-compositions/fertilizer-composition-errors";
import { K_FROM_K2O_FACTOR, P_FROM_P2O5_FACTOR } from "../../domain/fertilizer-compositions";
import { FertilizerErrorCode } from "../../domain/fertilizers/fertilizer";
import { DomainError } from "../../domain/shared/domain-error";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import {
  buildCompositionDraftLine,
  emptyCompositionEditorFormState,
  applyPhysicalStateChangeToDetails,
  emptyFertilizerDetailsFormState,
  formatNutrientRowNormalizationPreview,
  resolveCompositionEditorNormalizationPreview,
  resolveNutrientRowNormalizationPreview,
  selectableNutrientsForComposition,
  validateCompositionEditor,
  validateFertilizerDetailsForm,
  resolveSubmitFieldErrors,
} from "./new-fertilizer-form-model";

function makeNutrient(
  overrides: Partial<Nutrient> & Pick<Nutrient, "id" | "name" | "symbol">,
): Nutrient {
  return {
    category: "macronutriente",
    atomicMass: 14.007,
    isArchived: false,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const nutrients: readonly Nutrient[] = [
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Phosphorus",
    symbol: "P",
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000002",
    name: "Archived Zinc",
    symbol: "Zn",
    isArchived: true,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Iron",
    symbol: "Fe",
  }),
];

describe("newFertilizerFormModel", () => {
  it("excludes archived nutrients from composition selection", () => {
    expect(selectableNutrientsForComposition(nutrients).map((item) => item.symbol)).toEqual([
      "Fe",
      "P",
    ]);
  });

  it("clears water solubility when physical state changes to liquid", () => {
    const changed = applyPhysicalStateChangeToDetails(
      {
        ...emptyFertilizerDetailsFormState(),
        waterSolubilityGramsPerLiterAt20C: "200",
      },
      "LIQUID",
    );
    expect(changed.waterSolubilityGramsPerLiterAt20C).toBe("");
    expect(changed.physicalState).toBe("LIQUID");
  });

  it("rejects non-whole aqueous conductivity in details validation", () => {
    const errors = validateFertilizerDetailsForm({
      ...emptyFertilizerDetailsFormState(),
      name: "Product",
      packageQuantityValue: "1000",
      netWeightGrams: "1000",
      aqueousSolutionConductivityMicrosiemensPerCm: "10.2",
    });
    expect(errors.aqueousSolutionConductivityMicrosiemensPerCm).toContain("whole number");
  });

  it("validates invalid liquid net weight", () => {
    const errors = validateFertilizerDetailsForm({
      ...emptyFertilizerDetailsFormState(),
      name: "Product",
      physicalState: "LIQUID",
      packageQuantityValue: "1000",
      netWeightGrams: "0",
    });
    expect(errors.netWeightGrams).toBe(
      "Net weight must be a finite number greater than zero (grams).",
    );
  });

  it("validates percent values above 100 in the editor", () => {
    const errors = validateCompositionEditor(
      {
        nutrientId: nutrients[0]!.id,
        declaredValue: "150",
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      nutrients,
      [],
    );
    expect(errors.declaredValue).toBe("Percent values must be between 0 and 100.");
  });

  it("formats nutrient row normalization preview from domain logic", () => {
    const preview = resolveNutrientRowNormalizationPreview(
      {
        nutrientId: nutrients[0]!.id,
        nutrientName: "Phosphorus",
        nutrientSymbol: "P",
        percent: "10",
        chemicalForm: "P2O5",
        lockedArchived: false,
      },
      nutrients,
    );
    const label = formatNutrientRowNormalizationPreview(preview);
    expect(label).toMatch(/^Normalized:/);
    expect(label).toContain("% m/m");
  });

  it("normalizes P2O5 declarations for preview", () => {
    const preview = resolveCompositionEditorNormalizationPreview(
      {
        nutrientId: nutrients[0]!.id,
        declaredValue: "10",
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P2O5",
      },
      nutrients,
    );
    expect(preview.status).toBe("ready");
    if (preview.status === "ready") {
      expect(preview.normalizedValue).toBeCloseTo(10 * P_FROM_P2O5_FACTOR, 9);
    }
  });

  it("builds draft lines with normalized values", () => {
    const potassium = makeNutrient({
      id: "00000000-0000-4000-8000-000000000004",
      name: "Potassium",
      symbol: "K",
    });
    const line = buildCompositionDraftLine(
      "line-1",
      {
        nutrientId: potassium.id,
        declaredValue: "5",
        concentrationBase: "G_PER_L",
        chemicalForm: "K2O",
      },
      [...nutrients, potassium],
    );
    expect(line.normalizedValue).toBeCloseTo(5 * K_FROM_K2O_FACTOR, 9);
  });

  it("blocks duplicate nutrients in draft lines", () => {
    const existing = [
      buildCompositionDraftLine(
        "line-1",
        {
          nutrientId: nutrients[0]!.id,
          declaredValue: "10",
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
        nutrients,
      ),
    ];

    const errors = validateCompositionEditor(
      {
        ...emptyCompositionEditorFormState(),
        nutrientId: nutrients[0]!.id,
        declaredValue: "5",
        concentrationBase: "G_PER_L",
        chemicalForm: "P",
      },
      nutrients,
      existing,
    );

    expect(errors.duplicateNutrient).toContain("already has a composition declaration");
  });

  it("maps duplicate fertilizer name to the name field only", () => {
    const resolution = resolveSubmitFieldErrors(
      new ApplicationError(FertilizerApplicationErrorCode.NAME_DUPLICATE, "duplicate"),
    );
    expect(resolution.formMessage).toBeUndefined();
    expect(resolution.detailsErrors?.name).toBe("A fertilizer with the same name already exists.");
  });

  it("maps composition application errors to the composition section only", () => {
    const resolution = resolveSubmitFieldErrors(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "duplicate nutrient",
      ),
    );
    expect(resolution.formMessage).toBeUndefined();
    expect(resolution.compositionMessage).toBe(
      "This fertilizer already has a composition declaration for this nutrient.",
    );
  });

  it("maps domain validation errors to details fields without a form message", () => {
    const resolution = resolveSubmitFieldErrors(
      new DomainError(FertilizerErrorCode.NAME_REQUIRED, "name required"),
    );
    expect(resolution.formMessage).toBeUndefined();
    expect(resolution.detailsErrors?.name).toBe("Fertilizer name is required.");
  });
});