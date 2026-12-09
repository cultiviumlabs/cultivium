import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DomainError } from "../shared/domain-error";
import { lookupAtomicMass, STANDARD_ATOMIC_MASSES } from "./atomic-mass-table";
import {
  assertValidNutrientRecord,
  createNutrient,
  type Nutrient,
  NutrientErrorCode,
  updateNutrient,
} from "./nutrient";
import { createNutrientSeed, NUTRIENT_SEED_DEFINITIONS } from "./seed";

const SEED_SYMBOLS = [
  "N",
  "P",
  "K",
  "Ca",
  "Mg",
  "S",
  "Fe",
  "Mn",
  "Zn",
  "B",
  "Cu",
  "Co",
  "Mo",
  "Cl",
  "Si",
  "Na",
] as const;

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

function createTestNutrient(
  input: { name: string; symbol: string; category: Nutrient["category"]; description?: string },
  existing: readonly Nutrient[] = [],
  extras: { createId?: () => string; now?: () => Date; atomicMassTable?: typeof STANDARD_ATOMIC_MASSES } = {},
): Nutrient {
  return createNutrient(input, existing, {
    createId: extras.createId ?? sequentialUuid(),
    now: extras.now ?? sequentialClock(),
    atomicMassTable: extras.atomicMassTable,
  });
}

describe("entidade Nutriente", () => {
  it("persiste nutriente com campos obrigatórios e descrição ausente", () => {
    const nutrient = createTestNutrient({
      name: "Níquel",
      symbol: "Ni",
      category: "micronutriente",
    });

    expect(nutrient.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(nutrient.name).toBe("Níquel");
    expect(nutrient.symbol).toBe("Ni");
    expect(nutrient.category).toBe("micronutriente");
    expect(nutrient.atomicMass).toBe(STANDARD_ATOMIC_MASSES.Ni);
    expect(nutrient.isArchived).toBe(false);
    expect(nutrient.createdAt).toBe("2026-12-07T12:00:00.000Z");
    expect(nutrient.updatedAt).toBe("2026-12-07T12:00:00.000Z");
    expect(nutrient.description).toBeUndefined();
  });

  it("aceita descrição vazia ou ausente", () => {
    const withoutDescription = createTestNutrient({
      name: "Cobalto",
      symbol: "Co",
      category: "micronutriente",
    });
    const emptyDescription = createTestNutrient({
      name: "Cobalto",
      symbol: "Co",
      category: "micronutriente",
      description: "   ",
    });

    expect(withoutDescription.description).toBeUndefined();
    expect(emptyDescription.description).toBeUndefined();
  });

  it("recusa nutriente sem nome", () => {
    expect(() =>
      createTestNutrient({ name: "   ", symbol: "Ni", category: "micronutriente" }),
    ).toThrowError(new DomainError(NutrientErrorCode.NAME_REQUIRED, "Nutrient name is required."));
  });

  it("recusa nutriente sem símbolo", () => {
    expect(() =>
      createTestNutrient({ name: "Níquel", symbol: " ", category: "micronutriente" }),
    ).toThrowError(
      new DomainError(NutrientErrorCode.SYMBOL_REQUIRED, "Chemical symbol is required."),
    );
  });

  it("recusa categoria inválida", () => {
    expect(() =>
      createTestNutrient({
        name: "Níquel",
        symbol: "Ni",
        category: "secundário" as Nutrient["category"],
      }),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.CATEGORY_INVALID,
        "Category must be macronutrient, micronutrient, or beneficial.",
      ),
    );
  });
});

describe("seed normativo de dezesseis nutrientes", () => {
  it("provisiona exatamente os dezesseis nutrientes com símbolos e categorias do catálogo", () => {
    const seed = createNutrientSeed({
      createId: sequentialUuid(),
      now: sequentialClock(),
    });

    expect(seed).toHaveLength(16);
    expect(seed.map((nutrient) => nutrient.symbol)).toEqual([...SEED_SYMBOLS]);
    expect(NUTRIENT_SEED_DEFINITIONS.map((item) => [item.symbol, item.name])).toEqual([
      ["N", "Nitrogen"],
      ["P", "Phosphorus"],
      ["K", "Potassium"],
      ["Ca", "Calcium"],
      ["Mg", "Magnesium"],
      ["S", "Sulfur"],
      ["Fe", "Iron"],
      ["Mn", "Manganese"],
      ["Zn", "Zinc"],
      ["B", "Boron"],
      ["Cu", "Copper"],
      ["Co", "Cobalt"],
      ["Mo", "Molybdenum"],
      ["Cl", "Chlorine"],
      ["Si", "Silicon"],
      ["Na", "Sodium"],
    ]);
    expect(NUTRIENT_SEED_DEFINITIONS).toHaveLength(16);

    for (const nutrient of seed) {
      const definition = NUTRIENT_SEED_DEFINITIONS.find(
        (item) => item.symbol === nutrient.symbol,
      );
      expect(definition).toBeDefined();
      expect(nutrient.id).toBe(definition?.id);
      expect(nutrient.name).toBe(definition?.name);
      expect(nutrient.category).toBe(definition?.category);
      expect(nutrient.atomicMass).toBe(STANDARD_ATOMIC_MASSES[nutrient.symbol]);
      expect(nutrient.isArchived).toBe(false);
    }
  });

  it("usa identificadores estáveis por símbolo, independente de createId injetado", () => {
    const withCustomIds = createNutrientSeed({ createId: sequentialUuid(900) });
    const defaultSeed = createNutrientSeed();

    expect(withCustomIds.map((n) => [n.symbol, n.id])).toEqual(
      defaultSeed.map((n) => [n.symbol, n.id]),
    );
  });

  it("classifica macronutrientes, micronutrientes e benéficos conforme o catálogo", () => {
    const seed = createNutrientSeed({ createId: sequentialUuid() });
    const bySymbol = Object.fromEntries(seed.map((nutrient) => [nutrient.symbol, nutrient]));

    for (const symbol of ["N", "P", "K", "Ca", "Mg", "S"] as const) {
      expect(bySymbol[symbol]?.category).toBe("macronutriente");
    }
    for (const symbol of ["Fe", "Mn", "Zn", "B", "Cu", "Co", "Mo", "Cl"] as const) {
      expect(bySymbol[symbol]?.category).toBe("micronutriente");
    }
    expect(bySymbol.Si?.category).toBe("benéfico");
    expect(bySymbol.Na?.category).toBe("benéfico");
  });

  it("mantém nitrogênio único como N e não cria formas de declaração como nutrientes", () => {
    const seed = createNutrientSeed({ createId: sequentialUuid() });
    const symbols = seed.map((nutrient) => nutrient.symbol);
    const names = seed.map((nutrient) => nutrient.name.toLocaleLowerCase("pt-BR"));

    expect(symbols.filter((symbol) => symbol === "N")).toHaveLength(1);
    expect(symbols).not.toContain("NO3");
    expect(symbols).not.toContain("NH4");
    expect(symbols).not.toContain("P2O5");
    expect(symbols).not.toContain("K2O");
    expect(names.some((name) => name.includes("nítrico") || name.includes("amoniacal"))).toBe(
      false,
    );
  });

  it("não impede cadastro adicional após o seed", () => {
    const seed = createNutrientSeed({ createId: sequentialUuid() });
    const nickel = createTestNutrient(
      { name: "Níquel", symbol: "Ni", category: "micronutriente" },
      seed,
      { createId: sequentialUuid(100) },
    );

    expect(nickel.symbol).toBe("Ni");
    expect(seed).toHaveLength(16);
  });
});

describe("massa atômica", () => {
  it("atribui ao seed a massa da tabela de referência", () => {
    const seed = createNutrientSeed({ createId: sequentialUuid() });
    const phosphorus = seed.find((nutrient) => nutrient.symbol === "P");

    expect(phosphorus?.atomicMass).toBe(STANDARD_ATOMIC_MASSES.P);
    expect(phosphorus?.atomicMass).toBe(lookupAtomicMass("P"));
  });

  it("resolve massa atômica no cadastro com símbolo em outra capitalização", () => {
    const nutrient = createTestNutrient({
      name: "Níquel",
      symbol: "ni",
      category: "micronutriente",
    });

    expect(nutrient.symbol).toBe("Ni");
    expect(nutrient.atomicMass).toBe(STANDARD_ATOMIC_MASSES.Ni);
    expect(Number.isFinite(nutrient.atomicMass)).toBe(true);
    expect(nutrient.atomicMass).toBeGreaterThan(0);
  });

  it("recusa símbolo ausente da tabela de referência", () => {
    expect(() =>
      createTestNutrient({
        name: "Unóbtio",
        symbol: "Uuo",
        category: "benéfico",
      }),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.SYMBOL_UNKNOWN,
        "Use a valid chemical symbol for an element.",
      ),
    );
  });

  it("recusa massa atômica zero, negativa ou não finita na persistência", () => {
    const valid = createTestNutrient({
      name: "Níquel",
      symbol: "Ni",
      category: "micronutriente",
    });

    for (const atomicMass of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => assertValidNutrientRecord({ ...valid, atomicMass })).toThrowError(
        new DomainError(
          NutrientErrorCode.ATOMIC_MASS_INVALID,
          "Atomic mass must be a finite number greater than zero.",
        ),
      );
    }
  });

  it("não atualiza massa atômica persistida quando a tabela de referência muda", () => {
    const tableAtCreation = { ...STANDARD_ATOMIC_MASSES, P: 30.974 };
    const phosphorus = createTestNutrient(
      { name: "Fósforo", symbol: "P", category: "macronutriente" },
      [],
      { atomicMassTable: tableAtCreation },
    );
    const laterTable = { ...STANDARD_ATOMIC_MASSES, P: 31 };

    expect(phosphorus.atomicMass).toBe(30.974);
    expect(lookupAtomicMass("P", laterTable)).toBe(31);
    expect(phosphorus.atomicMass).not.toBe(lookupAtomicMass("P", laterTable));

    const renamed = updateNutrient(phosphorus, { name: "Fósforo elementar" }, [phosphorus]);
    expect(renamed.atomicMass).toBe(30.974);
  });

  it("usa a referência vigente na criação de um novo nutriente", () => {
    const table = { ...STANDARD_ATOMIC_MASSES, Co: 58.9 };
    const cobalt = createTestNutrient(
      { name: "Cobalto", symbol: "Co", category: "micronutriente" },
      [],
      { atomicMassTable: table },
    );

    expect(cobalt.atomicMass).toBe(58.9);
  });
});

describe("unicidade e imutabilidade", () => {
  it("recusa símbolo duplicado sem distinguir maiúsculas", () => {
    const iron = createTestNutrient({
      name: "Ferro",
      symbol: "Fe",
      category: "micronutriente",
    });

    expect(() =>
      createTestNutrient(
        { name: "Ferro extra", symbol: "fe", category: "micronutriente" },
        [iron],
        { createId: sequentialUuid(2) },
      ),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.SYMBOL_DUPLICATE,
        "A nutrient with this chemical symbol already exists.",
      ),
    );
  });

  it("recusa nome duplicado após normalização de espaços", () => {
    const phosphorus = createTestNutrient({
      name: "Fósforo",
      symbol: "P",
      category: "macronutriente",
    });

    expect(() =>
      createTestNutrient(
        { name: "  fósforo  ", symbol: "Si", category: "benéfico" },
        [phosphorus],
        { createId: sequentialUuid(2) },
      ),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.NAME_DUPLICATE,
        "A nutrient with this name already exists.",
      ),
    );
  });

  it("recusa identificador duplicado no mesmo tipo de entidade", () => {
    const createId = () => "00000000-0000-4000-8000-000000000001";
    const first = createTestNutrient(
      { name: "Níquel", symbol: "Ni", category: "micronutriente" },
      [],
      { createId },
    );

    expect(() =>
      createTestNutrient(
        { name: "Cobalto", symbol: "Co", category: "micronutriente" },
        [first],
        { createId },
      ),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.ID_DUPLICATE,
        "A nutrient with this identifier already exists.",
      ),
    );
  });

  it("mantém id inalterado ao editar o nome", () => {
    const nutrient = createTestNutrient({
      name: "Potássio",
      symbol: "K",
      category: "macronutriente",
    });
    const renamed = updateNutrient(
      nutrient,
      { name: "Potássio disponível" },
      [nutrient],
      { now: sequentialClock("2026-12-07T13:00:00.000Z") },
    );

    expect(renamed.id).toBe(nutrient.id);
    expect(renamed.name).toBe("Potássio disponível");
  });

  it("recusa alteração de símbolo após a criação", () => {
    const nutrient = createTestNutrient({
      name: "Fósforo",
      symbol: "P",
      category: "macronutriente",
    });

    expect(() =>
      updateNutrient(nutrient, { symbol: "K" } as never, [nutrient]),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.SYMBOL_IMMUTABLE,
        "The chemical symbol cannot be changed after creation.",
      ),
    );
  });

  it("recusa alteração de massa atômica após a criação", () => {
    const nutrient = createTestNutrient({
      name: "Fósforo",
      symbol: "P",
      category: "macronutriente",
    });

    expect(() =>
      updateNutrient(nutrient, { atomicMass: 31 } as never, [nutrient]),
    ).toThrowError(
      new DomainError(
        NutrientErrorCode.ATOMIC_MASS_IMMUTABLE,
        "Atomic mass cannot be changed after creation.",
      ),
    );
  });

  it("atualiza updatedAt em alteração efetiva e preserva createdAt", () => {
    const nutrient = createTestNutrient(
      { name: "Sódio", symbol: "Na", category: "benéfico" },
      [],
      { now: () => new Date("2026-12-07T12:00:00.000Z") },
    );

    const updated = updateNutrient(
      nutrient,
      { category: "micronutriente" },
      [nutrient],
      { now: () => new Date("2026-12-07T12:00:01.000Z") },
    );

    expect(updated.createdAt).toBe("2026-12-07T12:00:00.000Z");
    expect(updated.updatedAt).toBe("2026-12-07T12:00:01.000Z");
    expect(updated.category).toBe("micronutriente");
    expect(updated.symbol).toBe("Na");
    expect(updated.atomicMass).toBe(nutrient.atomicMass);
  });

  it("não altera updatedAt quando a edição não muda o registro", () => {
    const nutrient = createTestNutrient({
      name: "Sódio",
      symbol: "Na",
      category: "benéfico",
    });
    const unchanged = updateNutrient(
      nutrient,
      { name: "Sódio", category: "benéfico" },
      [nutrient],
      { now: sequentialClock("2026-12-08T00:00:00.000Z") },
    );

    expect(unchanged).toBe(nutrient);
    expect(unchanged.updatedAt).toBe(nutrient.updatedAt);
  });

  it("permite arquivar e desarquivar sem alterar id, símbolo ou massa atômica", () => {
    const nutrient = createTestNutrient({
      name: "Zinco",
      symbol: "Zn",
      category: "micronutriente",
    });
    const archived = updateNutrient(
      nutrient,
      { isArchived: true },
      [nutrient],
      { now: sequentialClock("2026-12-07T14:00:00.000Z") },
    );
    const restored = updateNutrient(
      archived,
      { isArchived: false },
      [archived],
      { now: sequentialClock("2026-12-07T15:00:00.000Z") },
    );

    expect(archived.isArchived).toBe(true);
    expect(restored.isArchived).toBe(false);
    expect(restored.id).toBe(nutrient.id);
    expect(restored.symbol).toBe("Zn");
    expect(restored.atomicMass).toBe(nutrient.atomicMass);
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
