import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DomainError } from "../shared/domain-error";
import {
  archiveFertilizer,
  assertValidFertilizerRecord,
  completeFertilizerRegistration,
  createFertilizer,
  FertilizerErrorCode,
  fertilizerNamesMatch,
  normalizeFertilizerNameForComparison,
  rehydrateFertilizer,
  type Fertilizer,
  unarchiveFertilizer,
  updateFertilizer,
} from "./fertilizer";

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function sequentialClock(startIso = "2026-12-07T12:00:00.000Z"): () => Date {
  let current = Date.parse(startIso);
  return () => {
    const date = new Date(current);
    current += 1000;
    return date;
  };
}

const solidKg = {
  packageQuantityValue: 1000,
  netWeightGrams: 1000,
} as const;

const liquidLiter1120 = {
  physicalState: "LIQUID" as const,
  packageQuantityValue: 1000,
  packageQuantityUnit: "ML" as const,
  netWeightGrams: 1120,
} as const;

function createTestFertilizer(
  input: Parameters<typeof createFertilizer>[0],
  extras: { createId?: () => string; now?: () => Date } = {},
): Fertilizer {
  return createFertilizer(input, {
    createId: extras.createId ?? sequentialUuid(),
    now: extras.now ?? sequentialClock(),
  });
}

describe("entidade Fertilizante", () => {
  it("cria fertilizante com todos os campos permitidos", () => {
    const fertilizer = createTestFertilizer({
      name: "  MAP  ",
      description: " Monoamônio fosfato ",
      ...liquidLiter1120,
    });

    expect(fertilizer.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(fertilizer.name).toBe("MAP");
    expect(fertilizer.description).toBe("Monoamônio fosfato");
    expect(fertilizer.physicalState).toBe("LIQUID");
    expect(fertilizer.physicalPropertiesStatus).toBe("COMPLETE");
    expect(fertilizer.packageQuantityValue).toBe(1000);
    expect(fertilizer.packageQuantityUnit).toBe("ML");
    expect(fertilizer.netWeightGrams).toBe(1120);
    expect(fertilizer.isArchived).toBe(false);
    expect(fertilizer.createdAt).toBe("2026-12-07T12:00:00.000Z");
    expect(fertilizer.updatedAt).toBe("2026-12-07T12:00:00.000Z");
  });

  it("cria fertilizante sólido com pacote em gramas acoplados", () => {
    const fertilizer = createTestFertilizer({ name: "Solução base", ...solidKg });

    expect(fertilizer.name).toBe("Solução base");
    expect(fertilizer.description).toBeUndefined();
    expect(fertilizer.physicalState).toBe("SOLID");
    expect(fertilizer.packageQuantityUnit).toBe("G");
    expect(fertilizer.netWeightGrams).toBe(1000);
  });

  it("recusa nome vazio ou contendo somente espaços", () => {
    expect(() => createTestFertilizer({ name: "", ...solidKg })).toThrowError(
      new DomainError(FertilizerErrorCode.NAME_REQUIRED, "Fertilizer name is required."),
    );
    expect(() => createTestFertilizer({ name: "   ", ...solidKg })).toThrowError(
      new DomainError(FertilizerErrorCode.NAME_REQUIRED, "Fertilizer name is required."),
    );
  });

  it("remove espaços excedentes nas extremidades do nome", () => {
    const fertilizer = createTestFertilizer({ name: "  Sulfato de magnésio  ", ...solidKg });

    expect(fertilizer.name).toBe("Sulfato de magnésio");
    expect(normalizeFertilizerNameForComparison("  SULFATO DE MAGNÉSIO  ")).toBe(
      normalizeFertilizerNameForComparison(fertilizer.name),
    );
    expect(fertilizerNamesMatch("  SULFATO DE MAGNÉSIO  ", fertilizer.name)).toBe(true);
  });

  it("recusa quantidade de pacote inválida", () => {
    expect(() =>
      createTestFertilizer({ name: "MAP", packageQuantityValue: 0, netWeightGrams: 1000 }),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.PACKAGE_QUANTITY_INVALID,
        "Value must be a finite number greater than zero.",
      ),
    );
  });

  it("recusa net weight inválido em líquidos", () => {
    expect(() =>
      createTestFertilizer({
        name: "MAP",
        physicalState: "LIQUID",
        packageQuantityValue: 1000,
        packageQuantityUnit: "ML",
        netWeightGrams: -1,
      }),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.NET_WEIGHT_INVALID,
        "Value must be a finite number greater than zero.",
      ),
    );
  });

  it("recusa sólido com net weight diferente do pacote em gramas", () => {
    expect(() =>
      createTestFertilizer({ name: "MAP", packageQuantityValue: 1000, netWeightGrams: 900 }),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.NET_WEIGHT_SOLID_MISMATCH,
        "Solid fertilizers must have net weight equal to package content in grams.",
      ),
    );
  });

  it("gera id como UUID v4 e mantém imutável na edição", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...solidKg });
    const updated = updateFertilizer(
      fertilizer,
      { name: "MAP refinado" },
      { now: sequentialClock("2026-12-07T13:00:00.000Z") },
    );

    expect(updated.id).toBe(fertilizer.id);
    expect(() => updateFertilizer(fertilizer, { id: "x" } as never, {})).toThrowError(
      new DomainError(
        FertilizerErrorCode.ID_IMMUTABLE,
        "The fertilizer identifier cannot be changed after creation.",
      ),
    );
  });

  it("mantém createdAt imutável em alterações efetivas", () => {
    const fertilizer = createTestFertilizer(
      { name: "MAP", ...solidKg },
      { now: () => new Date("2026-12-07T12:00:00.000Z") },
    );
    const updated = updateFertilizer(
      fertilizer,
      { description: "Novo texto" },
      { now: () => new Date("2026-12-07T12:00:01.000Z") },
    );

    expect(updated.createdAt).toBe("2026-12-07T12:00:00.000Z");
    expect(updated.updatedAt).toBe("2026-12-07T12:00:01.000Z");
    expect(() =>
      updateFertilizer(fertilizer, { createdAt: "2026-01-01T00:00:00.000Z" } as never, {}),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.CREATED_AT_IMMUTABLE,
        "The creation date cannot be changed.",
      ),
    );
  });

  it("atualiza updatedAt quando há mudança efetiva", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...solidKg });
    const updated = updateFertilizer(
      fertilizer,
      {
        physicalState: "LIQUID",
        packageQuantityValue: 946,
        packageQuantityUnit: "ML",
        netWeightGrams: 1070,
      },
      { now: sequentialClock("2026-12-07T14:00:00.000Z") },
    );

    expect(updated.physicalState).toBe("LIQUID");
    expect(updated.packageQuantityValue).toBe(946);
    expect(updated.netWeightGrams).toBe(1070);
    expect(updated.updatedAt).toBe("2026-12-07T14:00:00.000Z");
  });

  it("preserva updatedAt quando não há mudança efetiva", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", description: "Teste", ...solidKg });
    const unchanged = updateFertilizer(
      fertilizer,
      { name: "MAP", description: "Teste" },
      { now: sequentialClock("2026-12-08T00:00:00.000Z") },
    );

    expect(unchanged).toBe(fertilizer);
    expect(unchanged.updatedAt).toBe(fertilizer.updatedAt);
  });

  it("arquiva fertilizante", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...solidKg });
    const archived = archiveFertilizer(fertilizer, {
      now: sequentialClock("2026-12-07T15:00:00.000Z"),
    });

    expect(archived.isArchived).toBe(true);
    expect(archived.updatedAt).toBe("2026-12-07T15:00:00.000Z");
  });

  it("desarquiva fertilizante", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...solidKg });
    const archived = archiveFertilizer(fertilizer, {
      now: sequentialClock("2026-12-07T15:00:00.000Z"),
    });
    const restored = unarchiveFertilizer(archived, {
      now: sequentialClock("2026-12-07T16:00:00.000Z"),
    });

    expect(restored.isArchived).toBe(false);
    expect(restored.updatedAt).toBe("2026-12-07T16:00:00.000Z");
  });

  it("não altera updatedAt ao repetir arquivamento ou desarquivamento sem mudança", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...solidKg });
    const archived = archiveFertilizer(fertilizer, {
      now: sequentialClock("2026-12-07T15:00:00.000Z"),
    });
    const archivedAgain = archiveFertilizer(archived, {
      now: sequentialClock("2026-12-07T20:00:00.000Z"),
    });
    const restored = unarchiveFertilizer(archived, {
      now: sequentialClock("2026-12-07T16:00:00.000Z"),
    });
    const restoredAgain = unarchiveFertilizer(restored, {
      now: sequentialClock("2026-12-07T21:00:00.000Z"),
    });

    expect(archivedAgain).toBe(archived);
    expect(archivedAgain.updatedAt).toBe("2026-12-07T15:00:00.000Z");
    expect(restoredAgain).toBe(restored);
    expect(restoredAgain.updatedAt).toBe("2026-12-07T16:00:00.000Z");
  });

  it("permite cadastro sem composição nutricional", () => {
    const fertilizer = createTestFertilizer({ name: "Fertilizante sem composição", ...solidKg });

    assertValidFertilizerRecord(fertilizer);
    expect(fertilizer.name).toBe("Fertilizante sem composição");
  });

  it("exige pacote coerente ao mudar de líquido para sólido", () => {
    const fertilizer = createTestFertilizer({ name: "MAP", ...liquidLiter1120 });
    const solid = updateFertilizer(
      fertilizer,
      { physicalState: "SOLID", packageQuantityValue: 1000, netWeightGrams: 1000 },
      { now: sequentialClock("2026-12-07T17:00:00.000Z") },
    );

    expect(solid.physicalState).toBe("SOLID");
    expect(solid.packageQuantityUnit).toBe("G");
    expect(solid.netWeightGrams).toBe(1000);
    expect(solid.updatedAt).toBe("2026-12-07T17:00:00.000Z");
  });

  it("permite NEEDS_REGISTRATION sem pacote completo", () => {
    const migrated = rehydrateFertilizer({
      id: "00000000-0000-4000-8000-000000000099",
      name: "Legacy",
      physicalState: "LIQUID",
      physicalPropertiesStatus: "NEEDS_REGISTRATION",
      isArchived: false,
      createdAt: "2026-12-07T12:00:00.000Z",
      updatedAt: "2026-12-07T12:00:00.000Z",
    });
    assertValidFertilizerRecord(migrated);
    expect(() => updateFertilizer(migrated, { name: "Novo" }, {})).toThrowError(
      new DomainError(
        FertilizerErrorCode.PHYSICAL_PROPERTIES_INCOMPLETE,
        "Complete package quantity and net weight before updating this fertilizer.",
      ),
    );
  });

  it("persists optional aqueous solution properties on solids", () => {
    const fertilizer = createTestFertilizer({
      name: "Soluble solid",
      ...solidKg,
      waterSolubilityGramsPerLiterAt20C: 350,
      aqueousSolutionPhOnePercent: 5.2,
      aqueousSolutionConductivityMicrosiemensPerCm: 1200,
    });
    expect(fertilizer.waterSolubilityGramsPerLiterAt20C).toBe(350);
    expect(fertilizer.aqueousSolutionPhOnePercent).toBe(5.2);
    expect(fertilizer.aqueousSolutionConductivityMicrosiemensPerCm).toBe(1200);
  });

  it("rejects water solubility on liquid fertilizers", () => {
    expect(() =>
      createTestFertilizer({
        name: "Liquid with solubility",
        ...liquidLiter1120,
        waterSolubilityGramsPerLiterAt20C: 10,
      }),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.WATER_SOLUBILITY_LIQUID_FORBIDDEN,
        "Water solubility applies to solid fertilizers only.",
      ),
    );
  });

  it("rejects non-integer aqueous solution conductivity", () => {
    expect(() =>
      createTestFertilizer({
        name: "Bad conductivity",
        ...solidKg,
        aqueousSolutionConductivityMicrosiemensPerCm: 12.5,
      }),
    ).toThrowError(
      new DomainError(
        FertilizerErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID,
        "Electrical conductivity must be a whole number of microsiemens per centimeter.",
      ),
    );
  });

  it("clears aqueous fields when update sets null", () => {
    const fertilizer = createTestFertilizer({
      name: "With pH",
      ...solidKg,
      aqueousSolutionPhOnePercent: 6,
    });
    const updated = updateFertilizer(
      fertilizer,
      { aqueousSolutionPhOnePercent: null },
      { now: sequentialClock("2026-12-07T13:00:00.000Z") },
    );
    expect(updated.aqueousSolutionPhOnePercent).toBeUndefined();
  });

  it("completa registro de fertilizante migrado", () => {
    const migrated = rehydrateFertilizer({
      id: "00000000-0000-4000-8000-000000000098",
      name: "Legacy liquid",
      physicalState: "LIQUID",
      physicalPropertiesStatus: "NEEDS_REGISTRATION",
      isArchived: false,
      createdAt: "2026-12-07T12:00:00.000Z",
      updatedAt: "2026-12-07T12:00:00.000Z",
    });
    const completed = completeFertilizerRegistration(
      migrated,
      { name: "Legacy liquid", ...liquidLiter1120 },
      { now: sequentialClock("2026-12-07T18:00:00.000Z") },
    );
    expect(completed.physicalPropertiesStatus).toBe("COMPLETE");
    expect(completed.netWeightGrams).toBe(1120);
  });
});

describe("independência do domínio", () => {
  it("não importa React, MUI, IndexedDB nem APIs de interface", async () => {
    const domainRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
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