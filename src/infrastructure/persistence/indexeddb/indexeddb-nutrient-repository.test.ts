import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { describe, expect, it, beforeEach } from "vitest";
import { ApplicationError } from "../../../application/shared/application-error";
import { NutrientApplicationErrorCode } from "../../../application/nutrients/nutrient-errors";
import {
  createNutrient,
  createNutrientSeed,
  NUTRIENT_SEED_DEFINITIONS,
} from "../../../domain/nutrients";
import { IndexedDbError } from "./idb-errors";
import { IndexedDbNutrientRepository } from "./indexeddb-nutrient-repository";
import {
  assertNutrientStoreSchema,
  deleteNutrientDatabase,
  openNutrientDatabase,
} from "./open-database";
import {
  initializeNutrientPersistence,
  resetNutrientPersistenceSingleton,
} from "./initialize-nutrients";
import { ensureNutrientSeed } from "./seed-nutrients";
import {
  NUTRIENT_INDEX_NAME_KEY,
  NUTRIENT_INDEX_SYMBOL_KEY,
  NUTRIENT_STORE,
} from "./db-schema";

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
  return `cultivium-test-${randomUUID()}`;
}

function createFailingOpenFactory(
  failUntilAttempt: number,
): { factory: IDBFactory; getAttempts: () => number } {
  let attempts = 0;
  const realFactory = indexedDB;

  const factory = {
    open: (name: string, version?: number) => {
      attempts += 1;
      if (attempts < failUntilAttempt) {
        const request = {
          onerror: null as (() => void) | null,
          onsuccess: null as (() => void) | null,
          onupgradeneeded: null as (() => void) | null,
          onblocked: null as (() => void) | null,
          error: new DOMException("open failed", "UnknownError"),
          result: undefined,
        } as unknown as IDBOpenDBRequest;
        queueMicrotask(() => request.onerror?.({} as Event));
        return request;
      }
      return realFactory.open(name, version);
    },
  } as unknown as IDBFactory;

  return { factory, getAttempts: () => attempts };
}

describe("IndexedDB — banco de nutrientes", () => {
  beforeEach(() => {
    resetNutrientPersistenceSingleton();
  });

  it("inicializa o banco e cria o object store com índices de unicidade", async () => {
    const dbName = createIsolatedDbName();
    const db = await openNutrientDatabase({ dbName });
    assertNutrientStoreSchema(db);
    expect(db.objectStoreNames.contains(NUTRIENT_STORE)).toBe(true);

    const transaction = db.transaction(NUTRIENT_STORE, "readonly");
    const store = transaction.objectStore(NUTRIENT_STORE);
    expect(store.keyPath).toBe("id");
    expect(store.indexNames.contains(NUTRIENT_INDEX_NAME_KEY)).toBe(true);
    expect(store.indexNames.contains(NUTRIENT_INDEX_SYMBOL_KEY)).toBe(true);
    db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("remove do cache uma abertura rejeitada e permite nova tentativa", async () => {
    const dbName = createIsolatedDbName();
    const { factory, getAttempts } = createFailingOpenFactory(2);

    await expect(
      initializeNutrientPersistence({
        dbName,
        factory,
        seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
      }),
    ).rejects.toBeInstanceOf(IndexedDbError);

    const repository = await initializeNutrientPersistence({
      dbName,
      factory,
      seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
    });

    expect(getAttempts()).toBe(2);
    expect(await repository.list()).toHaveLength(16);
  });

  it("propaga falhas compreensíveis ao abrir o banco", async () => {
    const factory = {
      open: () => {
        const request = {
          onerror: null as (() => void) | null,
          onsuccess: null as (() => void) | null,
          onupgradeneeded: null as (() => void) | null,
          onblocked: null as (() => void) | null,
          error: new DOMException("open failed", "UnknownError"),
          result: undefined,
        } as unknown as IDBOpenDBRequest;
        queueMicrotask(() => request.onerror?.({} as Event));
        return request;
      },
    } as unknown as IDBFactory;

    await expect(
      openNutrientDatabase({ dbName: createIsolatedDbName(), factory }),
    ).rejects.toBeInstanceOf(IndexedDbError);
  });
});

describe("IndexedDbNutrientRepository", () => {
  beforeEach(() => {
    resetNutrientPersistenceSingleton();
  });

  it("insere, recupera, atualiza e exclui nutrientes em transações", async () => {
    const dbName = createIsolatedDbName();
    const db = await openNutrientDatabase({ dbName });
    const repository = new IndexedDbNutrientRepository(db, {});
    const domain = { createId: sequentialUuid(10), now: sequentialClock() };

    const nutrient = createNutrient(
      { name: "Níquel", symbol: "Ni", category: "micronutriente" },
      [],
      domain,
    );

    await repository.insert(nutrient);
    expect(await repository.findById(nutrient.id)).toEqual(nutrient);

    const renamed = createNutrient(
      { name: "Níquel refinado", symbol: "Ni", category: "micronutriente" },
      [],
      domain,
    );
    const updated = { ...nutrient, name: "Níquel refinado", updatedAt: renamed.updatedAt };
    await repository.replace(updated);
    expect((await repository.findById(nutrient.id))?.name).toBe("Níquel refinado");

    await repository.remove(nutrient.id);
    expect(await repository.findById(nutrient.id)).toBeUndefined();

    db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("enforça unicidade de nome e símbolo", async () => {
    const dbName = createIsolatedDbName();
    const repository = await initializeNutrientPersistence({
      dbName,
      seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
    });

    const domain = { createId: sequentialUuid(50), now: sequentialClock("2026-12-08T10:00:00.000Z") };
    const vanadium = createNutrient(
      { name: "Vanádio", symbol: "V", category: "micronutriente" },
      await repository.list(),
      domain,
    );
    await repository.insert(vanadium);

    await expect(
      repository.replace({ ...vanadium, name: "  Cobalt  " }),
    ).rejects.toThrowError(
      new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this name already exists.",
      ),
    );

    await expect(
      repository.replace({ ...vanadium, symbol: "co" }),
    ).rejects.toThrowError(
      new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this chemical symbol already exists.",
      ),
    );

    expect(await repository.isNameTaken("  cobalt  ")).toBe(true);
    expect(await repository.isSymbolTaken("CO")).toBe(true);
  });

  it("mantém dados após recriar o repositório", async () => {
    const dbName = createIsolatedDbName();
    const seedDeps = { createId: sequentialUuid(), now: sequentialClock() };

    const first = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    const nitrogen = (await first.list()).find((item) => item.symbol === "N");
    expect(nitrogen).toBeDefined();

    const updated = {
      ...nitrogen!,
      name: "Nitrogênio mineral",
      updatedAt: "2026-12-07T20:00:00.000Z",
    };
    await first.replace(updated);

    resetNutrientPersistenceSingleton(dbName);
    const second = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    const reloaded = await second.findById(nitrogen!.id);
    expect(reloaded?.name).toBe("Nitrogênio mineral");
    expect((await second.list())).toHaveLength(16);
  });

  it("semeia exatamente dezesseis nutrientes no primeiro acesso", async () => {
    const dbName = createIsolatedDbName();
    const repository = await initializeNutrientPersistence({
      dbName,
      seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
    });

    const nutrients = await repository.list();
    expect(nutrients).toHaveLength(16);
    const symbols = nutrients.map((item) => item.symbol).sort();
    const expected = NUTRIENT_SEED_DEFINITIONS.map((item) => item.symbol).sort();
    expect(symbols).toEqual(expected);
    expect(
      [...nutrients]
        .sort((left, right) => left.symbol.localeCompare(right.symbol))
        .map((item) => ({ symbol: item.symbol, name: item.name })),
    ).toEqual(
      [...NUTRIENT_SEED_DEFINITIONS]
        .sort((left, right) => left.symbol.localeCompare(right.symbol))
        .map((item) => ({ symbol: item.symbol, name: item.name })),
    );
  });

  it("não duplica o seed em inicializações posteriores", async () => {
    const dbName = createIsolatedDbName();
    const seedDeps = { createId: sequentialUuid(), now: sequentialClock() };

    const first = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    expect(await first.list()).toHaveLength(16);

    resetNutrientPersistenceSingleton(dbName);
    const second = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    expect(await second.list()).toHaveLength(16);

    const concurrent = await Promise.all([
      initializeNutrientPersistence({ dbName, seedDependencies: seedDeps }),
      initializeNutrientPersistence({ dbName, seedDependencies: seedDeps }),
      initializeNutrientPersistence({ dbName, seedDependencies: seedDeps }),
    ]);
    for (const repo of concurrent) {
      expect(await repo.list()).toHaveLength(16);
    }
  });

  it("preserva alterações do usuário após reinicialização", async () => {
    const dbName = createIsolatedDbName();
    const seedDeps = { createId: sequentialUuid(), now: sequentialClock("2026-12-07T18:00:00.000Z") };

    const repository = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    const phosphorus = (await repository.list()).find((item) => item.symbol === "P")!;

    await repository.replace({
      ...phosphorus,
      name: "Fósforo disponível",
      updatedAt: "2026-12-07T19:00:00.000Z",
    });

    resetNutrientPersistenceSingleton(dbName);
    const reopened = await initializeNutrientPersistence({ dbName, seedDependencies: seedDeps });
    const saved = await reopened.findById(phosphorus.id);
    expect(saved?.name).toBe("Fósforo disponível");
    expect(saved?.symbol).toBe("P");
  });

  it("consulta referências externas na exclusão", async () => {
    const dbName = createIsolatedDbName();
    const repository = await initializeNutrientPersistence({
      dbName,
      seedDependencies: { createId: sequentialUuid(), now: sequentialClock() },
      referenceChecker: {
        isNutrientReferenced: (id) => id === "00000000-0000-4000-8000-000000000001",
      },
    });

    expect(
      await repository.hasReferences("00000000-0000-4000-8000-000000000001"),
    ).toBe(true);
    expect(
      await repository.hasReferences("00000000-0000-4000-8000-000000000099"),
    ).toBe(false);
  });

  it("recusa inserção com identificador duplicado", async () => {
    const dbName = createIsolatedDbName();
    const db = await openNutrientDatabase({ dbName });
    const repository = new IndexedDbNutrientRepository(db);

    const seed = createNutrientSeed({
      createId: sequentialUuid(),
      now: sequentialClock(),
    });
    await repository.insert(seed[0]!);

    await expect(repository.insert(seed[0]!)).rejects.toThrowError(
      new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this identifier already exists.",
      ),
    );
  });

  it("não reinsere seed quando o armazenamento já possui registros", async () => {
    const dbName = createIsolatedDbName();
    const db = await openNutrientDatabase({ dbName });
    const domain = { createId: sequentialUuid(80), now: sequentialClock() };
    const repository = new IndexedDbNutrientRepository(db);
    const manual = createNutrient(
      { name: "Cobalto", symbol: "Co", category: "micronutriente" },
      [],
      domain,
    );
    await repository.insert(manual);

    await ensureNutrientSeed(db, {
      lockKey: dbName,
      seedDependencies: { createId: sequentialUuid(90), now: sequentialClock() },
    });

    expect(await repository.list()).toHaveLength(16);
    expect((await repository.findById(manual.id))?.symbol).toBe("Co");
    expect((await repository.findById(manual.id))?.name).toBe("Cobalto");
  });
});