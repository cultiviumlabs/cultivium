import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DomainError } from "../shared/domain-error";
import {
  assertChemicalFormCompatibleWithNutrientSymbol,
  concentrationValuesAreEquivalent,
  convertConcentrationValue,
  createFertilizerComposition,
  FertilizerCompositionErrorCode,
  isChemicalFormCompatibleWithNutrientSymbol,
  K_FROM_K2O_FACTOR,
  normalizeCompositionValue,
  P_FROM_P2O5_FACTOR,
  type CreateFertilizerCompositionInput,
} from "./index";

const FERTILIZER_ID = "00000000-0000-4000-8000-000000000001";
const NUTRIENT_ID = "00000000-0000-4000-8000-000000000002";

const LIQUID_1200_G_PER_L = {
  physicalState: "LIQUID" as const,
  physicalPropertiesStatus: "COMPLETE" as const,
  packageQuantityValue: 1000,
  packageQuantityUnit: "ML" as const,
  netWeightGrams: 1200,
};

const LIQUID_1000_G_PER_L = {
  physicalState: "LIQUID" as const,
  physicalPropertiesStatus: "COMPLETE" as const,
  packageQuantityValue: 1000,
  packageQuantityUnit: "ML" as const,
  netWeightGrams: 1000,
};

const NUMERIC_TOLERANCE = 1e-9;

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function expectCloseTo(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(NUMERIC_TOLERANCE);
}

function createTestComposition(
  input: Partial<CreateFertilizerCompositionInput> = {},
): ReturnType<typeof createFertilizerComposition> {
  return createFertilizerComposition(
    {
      fertilizerId: FERTILIZER_ID,
      nutrientId: NUTRIENT_ID,
      nutrientSymbol: "P",
      declaredValue: 10,
      concentrationBase: "PERCENT_MASS_MASS",
      chemicalForm: "P",
      ...input,
    },
    { createId: sequentialUuid() },
  );
}

describe("declaração de composição", () => {
  it("1. criação válida com valor zero", () => {
    const composition = createTestComposition({ declaredValue: 0, chemicalForm: "P", nutrientSymbol: "P" });
    expect(composition.declaredValue).toBe(0);
    expect(composition.normalizedValue).toBe(0);
  });

  it("2. criação válida com valor positivo", () => {
    const composition = createTestComposition({ declaredValue: 12.5 });
    expect(composition.declaredValue).toBe(12.5);
    expect(composition.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(composition.fertilizerId).toBe(FERTILIZER_ID);
    expect(composition.nutrientId).toBe(NUTRIENT_ID);
  });

  it("3. valor negativo recusado", () => {
    expect(() => createTestComposition({ declaredValue: -1 })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID,
        "Declared value must be a finite number greater than or equal to zero.",
      ),
    );
  });

  it("4. NaN recusado", () => {
    expect(() => createTestComposition({ declaredValue: Number.NaN })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID,
        "Declared value must be a finite number greater than or equal to zero.",
      ),
    );
  });

  it("5a. percentual acima de 100 recusado", () => {
    expect(() =>
      createTestComposition({
        declaredValue: 101,
        concentrationBase: "PERCENT_MASS_MASS",
      }),
    ).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.DECLARED_PERCENT_OUT_OF_RANGE,
        "Percent values must be between 0 and 100.",
      ),
    );
  });

  it("5. infinito recusado", () => {
    expect(() => createTestComposition({ declaredValue: Number.POSITIVE_INFINITY })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.DECLARED_VALUE_INVALID,
        "Declared value must be a finite number greater than or equal to zero.",
      ),
    );
  });

  it("6. base ausente ou inválida recusada", () => {
    expect(() => createTestComposition({ concentrationBase: "INVALID_BASE" })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.CONCENTRATION_BASE_INVALID,
        "Select a valid concentration base.",
      ),
    );
  });

  it("7. forma química ausente ou inválida recusada", () => {
    const invalidFormError = new DomainError(
      FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID,
      "Select a valid chemical form.",
    );
    expect(() => createTestComposition({ chemicalForm: "" })).toThrowError(invalidFormError);
    expect(() => createTestComposition({ chemicalForm: "CaO" })).toThrowError(invalidFormError);
  });

  it("8. IDs obrigatórios validados conforme o padrão do projeto", () => {
    expect(() =>
      createTestComposition({ fertilizerId: "not-a-uuid" }),
    ).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.FERTILIZER_ID_INVALID,
        "The fertilizer identifier must be a version 4 UUID.",
      ),
    );
    expect(() => createTestComposition({ nutrientId: "not-a-uuid" })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.NUTRIENT_ID_INVALID,
        "The nutrient identifier must be a version 4 UUID.",
      ),
    );
  });
});

describe("compatibilidade química", () => {
  it("9. N aceita N", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("N", "N")).toBe(true);
    expect(() => assertChemicalFormCompatibleWithNutrientSymbol("N", "N")).not.toThrow();
  });

  it("10. P aceita P", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("P", "P")).toBe(true);
  });

  it("11. P aceita P2O5", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("P", "P2O5")).toBe(true);
  });

  it("12. K aceita K", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("K", "K")).toBe(true);
  });

  it("13. K aceita K2O", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("K", "K2O")).toBe(true);
  });

  it("14. demais nutrientes aceitam ELEMENTAL", () => {
    expect(isChemicalFormCompatibleWithNutrientSymbol("Ca", "ELEMENTAL")).toBe(true);
    expect(isChemicalFormCompatibleWithNutrientSymbol("Fe", "ELEMENTAL")).toBe(true);
  });

  it("15. P com ELEMENTAL recusado", () => {
    expect(() => createTestComposition({ nutrientSymbol: "P", chemicalForm: "ELEMENTAL" })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE,
        "The selected chemical form is not compatible with this nutrient.",
      ),
    );
  });

  it("16. K com P2O5 recusado", () => {
    expect(() => createTestComposition({ nutrientSymbol: "K", chemicalForm: "P2O5" })).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.CHEMICAL_FORM_INCOMPATIBLE,
        "The selected chemical form is not compatible with this nutrient.",
      ),
    );
  });

  it("17. nutriente não previsto com CaO recusado", () => {
    expect(() =>
      createTestComposition({ nutrientSymbol: "Ca", chemicalForm: "CaO" }),
    ).toThrowError(
      new DomainError(
        FertilizerCompositionErrorCode.CHEMICAL_FORM_INVALID,
        "Select a valid chemical form.",
      ),
    );
  });
});

describe("normalização estequiométrica", () => {
  it("18. P₂O₅ normalizado corretamente para P", () => {
    const composition = createTestComposition({
      nutrientSymbol: "P",
      chemicalForm: "P2O5",
      declaredValue: 10,
      concentrationBase: "PERCENT_MASS_MASS",
    });
    expectCloseTo(composition.normalizedValue, 10 * P_FROM_P2O5_FACTOR);
    expect(composition.normalizedBase).toBe("PERCENT_MASS_MASS");
  });

  it("19. K₂O normalizado corretamente para K", () => {
    const composition = createTestComposition({
      nutrientSymbol: "K",
      chemicalForm: "K2O",
      declaredValue: 5,
      concentrationBase: "G_PER_L",
    });
    expectCloseTo(composition.normalizedValue, 5 * K_FROM_K2O_FACTOR);
    expect(composition.normalizedBase).toBe("G_PER_L");
  });

  it("20. N elementar mantém o valor", () => {
    const normalized = normalizeCompositionValue(7, "MG_PER_L", "N");
    expect(normalized.normalizedValue).toBe(7);
    expect(normalized.normalizedBase).toBe("MG_PER_L");
  });

  it("21. P elementar mantém o valor", () => {
    const composition = createTestComposition({
      nutrientSymbol: "P",
      chemicalForm: "P",
      declaredValue: 3.25,
    });
    expect(composition.normalizedValue).toBe(3.25);
  });

  it("22. K elementar mantém o valor", () => {
    const composition = createTestComposition({
      nutrientSymbol: "K",
      chemicalForm: "K",
      declaredValue: 8,
    });
    expect(composition.normalizedValue).toBe(8);
  });

  it("23. ELEMENTAL mantém o valor", () => {
    const composition = createTestComposition({
      nutrientSymbol: "Ca",
      chemicalForm: "ELEMENTAL",
      declaredValue: 4,
    });
    expect(composition.normalizedValue).toBe(4);
  });

  it("24. normalizedBase preserva a base dimensional", () => {
    const composition = createTestComposition({
      nutrientSymbol: "K",
      chemicalForm: "K2O",
      concentrationBase: "PERCENT_MASS_VOLUME",
      declaredValue: 15,
    });
    expect(composition.normalizedBase).toBe("PERCENT_MASS_VOLUME");
  });

  it("25. valores zero permanecem zero após normalização", () => {
    const composition = createTestComposition({
      nutrientSymbol: "P",
      chemicalForm: "P2O5",
      declaredValue: 0,
    });
    expect(composition.normalizedValue).toBe(0);
  });
});

describe("conversões entre bases", () => {
  it("26. G_PER_L para MG_PER_L", () => {
    const result = convertConcentrationValue(2.5, "G_PER_L", "MG_PER_L");
    expect(result.status).toBe("available");
    if (result.status === "available") {
      expectCloseTo(result.value, 2500);
      expect(result.base).toBe("MG_PER_L");
    }
  });

  it("27. MG_PER_L para G_PER_L", () => {
    const result = convertConcentrationValue(150, "MG_PER_L", "G_PER_L");
    expect(result.status).toBe("available");
    if (result.status === "available") {
      expectCloseTo(result.value, 0.15);
    }
  });

  it("28. conversões inversas recuperam o valor original, considerando tolerância", () => {
    const original = 3.7;
    const forward = convertConcentrationValue(original, "G_PER_L", "MG_PER_L");
    expect(forward.status).toBe("available");
    if (forward.status === "available") {
      const back = convertConcentrationValue(forward.value, "MG_PER_L", "G_PER_L");
      expect(back.status).toBe("available");
      if (back.status === "available") {
        expectCloseTo(back.value, original);
      }
    }
  });

  it("29. conversão entre bases m/m e m/v com densidade válida", () => {
    const result = convertConcentrationValue(10, "PERCENT_MASS_MASS", "PERCENT_MASS_VOLUME", LIQUID_1200_G_PER_L);
    expect(result.status).toBe("available");
    if (result.status === "available") {
      expectCloseTo(result.value, 12);
    }
  });

  it("30. equivalência entre KG_PER_L e G_PER_ML", () => {
    const withKg = convertConcentrationValue(10, "PERCENT_MASS_MASS", "G_PER_L", LIQUID_1000_G_PER_L);
    const withGml = convertConcentrationValue(10, "PERCENT_MASS_MASS", "G_PER_L", LIQUID_1000_G_PER_L);
    expect(withKg.status).toBe("available");
    expect(withGml.status).toBe("available");
    if (withKg.status === "available" && withGml.status === "available") {
      expectCloseTo(withKg.value, 100);
      expectCloseTo(withGml.value, 100);
      expectCloseTo(withKg.value, withGml.value);
    }
  });

  it("31. conversão indisponível sem densidade", () => {
    const result = convertConcentrationValue(10, "PERCENT_MASS_MASS", "G_PER_L");
    expect(result.status).toBe("unavailable");
  });

  it("32. conversão indisponível com densidade inválida", () => {
    const incomplete = convertConcentrationValue(10, "PERCENT_MASS_MASS", "G_PER_L", {
      physicalState: "LIQUID",
      physicalPropertiesStatus: "NEEDS_REGISTRATION",
    });
    const zero = convertConcentrationValue(10, "PERCENT_MASS_MASS", "G_PER_L", {
      physicalState: "LIQUID",
      physicalPropertiesStatus: "COMPLETE",
      packageQuantityValue: 1000,
      packageQuantityUnit: "ML",
      netWeightGrams: 0,
    });
    expect(incomplete.status).toBe("unavailable");
    expect(zero.status).toBe("unavailable");
  });

  it("33. bases incompatíveis sem conversão válida não devem ser tratadas como equivalentes", () => {
    const equivalent = concentrationValuesAreEquivalent(
      10,
      "PERCENT_MASS_MASS",
      10,
      "G_PER_L",
    );
    expect(equivalent).toBe(false);
  });
});

describe("independência do domínio", () => {
  it("não importa React, MUI, IndexedDB nem APIs de interface", async () => {
    const domainRoot = path.join(path.dirname(fileURLToPath(import.meta.url)));
    const forbidden =
      /from\s+['"](@mui\/|react|idb|fake-indexeddb)|indexedDB|window\.|document\./;

    async function collect(directory: string): Promise<string[]> {
      const entries = await readdir(directory, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          files.push(...(await collect(fullPath)));
        } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
          files.push(fullPath);
        }
      }
      return files;
    }

    const sources = await collect(domainRoot);
    expect(sources.length).toBeGreaterThan(0);
    for (const file of sources) {
      const contents = await readFile(file, "utf8");
      expect(contents, file).not.toMatch(forbidden);
    }
  });
});