import { describe, expect, it } from "vitest";
import { createNutrientSeed } from "../../domain/nutrients";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions";
import {
  buildNutrientCompositionFormRows,
  buildUpdateFertilizerWithCompositionsInput,
  mapCompositionsToDraftLines,
  mapFertilizerToDetailsForm,
  nutrientOptionsForCompositionEditor,
  validateCompositionEditor,
} from "./new-fertilizer-form-model";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";

const nutrients = createNutrientSeed();
const phosphorus = nutrients.find((item) => item.symbol === "P")!;

describe("edit fertilizer form model", () => {
  it("maps fertilizer details and composition lines for editing", () => {
    const fertilizer = createTestFertilizer(
      {
        name: "Blend A",
        description: "Notes",
        physicalState: "LIQUID",
        packageQuantityValue: 1000,
        packageQuantityUnit: "ML",
        netWeightGrams: 1200,
      },
      { createId: () => "00000000-0000-4000-8000-000000000001", now: () => new Date("2020-01-01") },
    );
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        nutrientSymbol: phosphorus.symbol,
        declaredValue: 8,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      { createId: () => "00000000-0000-4000-8000-000000000002" },
    );

    expect(mapFertilizerToDetailsForm(fertilizer).name).toBe("Blend A");
    const lines = mapCompositionsToDraftLines([composition], nutrients);
    expect(lines[0]?.compositionId).toBe(composition.id);
    expect(lines[0]?.declaredValue).toBe(8);
  });

  it("includes archived nutrients in the editor only for preserved declarations", () => {
    const archived = { ...phosphorus, isArchived: true };
    const active = nutrients.find((item) => item.symbol === "K")!;
    const catalog = [archived, active];
    const line = mapCompositionsToDraftLines(
      [
        createFertilizerComposition(
          {
            fertilizerId: "00000000-0000-4000-8000-000000000099",
            nutrientId: archived.id,
            nutrientSymbol: archived.symbol,
            declaredValue: 1,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
          { createId: () => "00000000-0000-4000-8000-000000000010" },
        ),
      ],
      catalog,
    )[0]!;

    const options = nutrientOptionsForCompositionEditor(catalog, line);
    expect(options.some((item) => item.id === archived.id)).toBe(true);
    expect(validateCompositionEditor(
      {
        nutrientId: archived.id,
        declaredValue: "2",
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      catalog,
      [line],
      line.clientId,
    )).toEqual({});
  });

  it("builds update input preserving composition ids", () => {
    const lines = mapCompositionsToDraftLines(
      [
        createFertilizerComposition(
          {
            fertilizerId: "00000000-0000-4000-8000-000000000099",
            nutrientId: phosphorus.id,
            nutrientSymbol: phosphorus.symbol,
            declaredValue: 2,
            concentrationBase: "PERCENT_MASS_VOLUME",
            chemicalForm: "P",
          },
          { createId: () => "00000000-0000-4000-8000-000000000010" },
        ),
      ],
      nutrients,
    );
    const rows = buildNutrientCompositionFormRows(nutrients, lines);
    const input = buildUpdateFertilizerWithCompositionsInput(
      {
        name: "Blend",
        description: "",
        physicalState: "SOLID",
        packageQuantityValue: "1000",
        netWeightGrams: "1000",
        waterSolubilityGramsPerLiterAt20C: "",
        aqueousSolutionPhOnePercent: "",
        aqueousSolutionConductivityMicrosiemensPerCm: "",
      },
      rows,
    );

    expect(input.compositions[0]?.id).toBe("00000000-0000-4000-8000-000000000010");
  });
});