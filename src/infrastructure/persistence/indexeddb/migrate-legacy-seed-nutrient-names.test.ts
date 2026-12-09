import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createNutrient,
  NUTRIENT_SEED_DEFINITIONS,
  type Nutrient,
} from "../../../domain/nutrients";
import {
  initializeNutrientPersistence,
  resetNutrientPersistenceSingleton,
} from "./initialize-nutrients";
import { IndexedDbNutrientRepository } from "./indexeddb-nutrient-repository";
import {
  LEGACY_SEED_NUTRIENT_NAMES,
  migrateLegacySeedNutrientNames,
  planLegacySeedNutrientNameUpdates,
} from "./migrate-legacy-seed-nutrient-names";
import { toPersistedNutrientRecord } from "./nutrient-record";
import { openNutrientDatabase } from "./open-database";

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

function createIsolatedDbName(): string {
  return `cultivium-legacy-seed-${randomUUID()}`;
}

function createLegacyPortugueseCatalog(): Nutrient[] {
  const catalog: Nutrient[] = [];
  const domain = { createId: sequentialUuid(), now: sequentialClock() };
  for (const legacy of LEGACY_SEED_NUTRIENT_NAMES) {
    const definition = NUTRIENT_SEED_DEFINITIONS.find((item) => item.symbol === legacy.symbol);
    expect(definition).toBeDefined();
    catalog.push(
      createNutrient(
        {
          name: legacy.name,
          symbol: legacy.symbol,
          category: definition!.category,
        },
        catalog,
        domain,
      ),
    );
  }
  return catalog;
}

async function persistCatalog(dbName: string, catalog: readonly Nutrient[]): Promise<void> {
  const db = await openNutrientDatabase({ dbName });
  const repository = new IndexedDbNutrientRepository(db);
  for (const nutrient of catalog) {
    await repository.insert(nutrient);
  }
  db.close();
}

describe("planLegacySeedNutrientNameUpdates", () => {
  it("renames only rows that still have the known Portuguese seed name and symbol", () => {
    const catalog = createLegacyPortugueseCatalog();
    const customized = catalog.map((nutrient) =>
      nutrient.symbol === "N" ? { ...nutrient, name: "Nitrogênio mineral" } : nutrient,
    );

    const updates = planLegacySeedNutrientNameUpdates(customized);
    expect(updates).toHaveLength(15);
    expect(updates.some((item) => item.id === customized.find((row) => row.symbol === "N")?.id)).toBe(
      false,
    );
    expect(updates.find((item) => item.nextName === "Phosphorus")).toBeDefined();
  });

  it("does not rename when the English name is already taken by another nutrient", () => {
    const catalog = createLegacyPortugueseCatalog();
    const withConflict = [
      ...catalog,
      createNutrient(
        { name: "Nitrogen", symbol: "Ni", category: "micronutriente" },
        catalog,
        { createId: sequentialUuid(200), now: sequentialClock() },
      ),
    ];

    const updates = planLegacySeedNutrientNameUpdates(withConflict);
    expect(updates.some((item) => item.nextName === "Nitrogen")).toBe(false);
    expect(updates).toHaveLength(15);
  });
});

describe("migração de nomes antigos do seed", () => {
  beforeEach(() => {
    resetNutrientPersistenceSingleton();
  });

  it("provisiona os dezesseis nomes em inglês em um banco novo", async () => {
    const dbName = createIsolatedDbName();
    const repository = await initializeNutrientPersistence({
      dbName,
      seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
    });

    const listed = await repository.list();
    expect(listed).toHaveLength(16);
    expect(
      listed
        .map((item) => ({ symbol: item.symbol, name: item.name }))
        .sort((left, right) => left.symbol.localeCompare(right.symbol)),
    ).toEqual(
      NUTRIENT_SEED_DEFINITIONS.map((item) => ({ symbol: item.symbol, name: item.name })).sort(
        (left, right) => left.symbol.localeCompare(right.symbol),
      ),
    );
  });

  it("atualiza bancos existentes que ainda têm os nomes portugueses do seed", async () => {
    const dbName = createIsolatedDbName();
    const catalog = createLegacyPortugueseCatalog();
    await persistCatalog(dbName, catalog);

    const repository = await initializeNutrientPersistence({
      dbName,
      seedDependencies: { createId: sequentialUuid(90), now: sequentialClock() },
    });

    const listed = await repository.list();
    expect(listed).toHaveLength(16);
    for (const legacy of catalog) {
      const updated = listed.find((item) => item.id === legacy.id);
      const definition = NUTRIENT_SEED_DEFINITIONS.find((item) => item.symbol === legacy.symbol);
      expect(updated?.name).toBe(definition?.name);
      expect(updated?.id).toBe(legacy.id);
      expect(updated?.symbol).toBe(legacy.symbol);
      expect(updated?.category).toBe(legacy.category);
      expect(updated?.atomicMass).toBe(legacy.atomicMass);
      expect(updated?.isArchived).toBe(legacy.isArchived);
      expect(updated?.createdAt).toBe(legacy.createdAt);
      expect(updated?.updatedAt).toBe(legacy.updatedAt);
      expect(updated?.description).toBe(legacy.description);
    }
  });

  it("não altera nomes personalizados pelo usuário", async () => {
    const dbName = createIsolatedDbName();
    const catalog = createLegacyPortugueseCatalog().map((nutrient) =>
      nutrient.symbol === "P"
        ? { ...nutrient, name: "Fósforo disponível", description: "Custom label" }
        : nutrient,
    );
    await persistCatalog(dbName, catalog);

    const repository = await initializeNutrientPersistence({ dbName });
    const phosphorus = (await repository.list()).find((item) => item.symbol === "P");
    expect(phosphorus?.name).toBe("Fósforo disponível");
    expect(phosphorus?.description).toBe("Custom label");
    expect((await repository.list()).find((item) => item.symbol === "N")?.name).toBe("Nitrogen");
  });

  it("preserva nutrientes adicionais cadastrados pelo usuário", async () => {
    const dbName = createIsolatedDbName();
    const catalog = createLegacyPortugueseCatalog();
    const nickel = createNutrient(
      { name: "Nickel", symbol: "Ni", category: "micronutriente", description: "User added" },
      catalog,
      { createId: sequentialUuid(50), now: sequentialClock("2026-12-07T16:00:00.000Z") },
    );
    await persistCatalog(dbName, [...catalog, nickel]);

    const repository = await initializeNutrientPersistence({ dbName });
    const listed = await repository.list();
    expect(listed).toHaveLength(17);
    const preserved = listed.find((item) => item.id === nickel.id);
    expect(preserved).toEqual(nickel);
    expect(listed.find((item) => item.symbol === "Fe")?.name).toBe("Iron");
  });

  it("pode ser executada mais de uma vez sem alterações adicionais", async () => {
    const dbName = createIsolatedDbName();
    await persistCatalog(dbName, createLegacyPortugueseCatalog());

    const first = await initializeNutrientPersistence({ dbName });
    const afterFirst = (await first.list()).map((item) => ({ ...item }));

    resetNutrientPersistenceSingleton(dbName);
    const db = await openNutrientDatabase({ dbName });
    await migrateLegacySeedNutrientNames(db, { lockKey: `${dbName}-repeat` });
    db.close();

    resetNutrientPersistenceSingleton(dbName);
    const second = await initializeNutrientPersistence({ dbName });
    expect(await second.list()).toEqual(afterFirst);
  });

  it("atualiza somente name e nameKey no registro persistido", async () => {
    const dbName = createIsolatedDbName();
    const catalog = createLegacyPortugueseCatalog();
    const zinc = catalog.find((item) => item.symbol === "Zn")!;
    const archivedZinc = { ...zinc, isArchived: true, description: "Keep me" };
    await persistCatalog(
      dbName,
      catalog.map((item) => (item.id === zinc.id ? archivedZinc : item)),
    );

    const repository = await initializeNutrientPersistence({ dbName });
    const updated = (await repository.list()).find((item) => item.id === zinc.id);
    expect(updated).toEqual({
      ...archivedZinc,
      name: "Zinc",
    });
  });
});

describe("nameKey após a migração", () => {
  beforeEach(() => {
    resetNutrientPersistenceSingleton();
  });

  it("permite localizar o nutriente migrado pela chave de nome em inglês", async () => {
    const dbName = createIsolatedDbName();
    await persistCatalog(dbName, createLegacyPortugueseCatalog());
    const repository = await initializeNutrientPersistence({ dbName });

    expect(await repository.isNameTaken("Nitrogen")).toBe(true);
    expect(await repository.isNameTaken("Nitrogênio")).toBe(false);
  });
});

describe("toPersistedNutrientRecord permanece compatível", () => {
  it("recalcula nameKey a partir do nome em inglês", () => {
    const nutrient = createNutrient(
      { name: "Nitrogen", symbol: "N", category: "macronutriente" },
      [],
      { createId: sequentialUuid(), now: sequentialClock() },
    );
    expect(toPersistedNutrientRecord(nutrient).nameKey).toBe("nitrogen");
  });
});
