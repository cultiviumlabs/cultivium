import { describe, expect, it } from "vitest";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { DomainError } from "../../domain/shared/domain-error";
import {
  createNutrientSeed,
  NutrientErrorCode,
  type Nutrient,
} from "../../domain/nutrients";
import { ApplicationError } from "../shared/application-error";
import {
  archiveNutrientUseCase,
  createNutrientUseCase,
  deleteNutrientUseCase,
  getNutrientUseCase,
  listNutrientsUseCase,
  NutrientApplicationErrorCode,
  unarchiveNutrientUseCase,
  updateNutrientUseCase,
  type NutrientUseCaseContext,
} from "./index";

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

function createContext(
  repository: InMemoryNutrientRepository,
  extras: { createId?: () => string; now?: () => Date } = {},
): NutrientUseCaseContext {
  return {
    repository,
    domain: {
      createId: extras.createId ?? sequentialUuid(),
      now: extras.now ?? sequentialClock(),
    },
  };
}

function seedRepository(): { repository: InMemoryNutrientRepository; seed: Nutrient[] } {
  const seed = createNutrientSeed({ createId: sequentialUuid(), now: sequentialClock() });
  const repository = new InMemoryNutrientRepository({ initial: seed });
  return { repository, seed };
}

describe("casos de uso de nutrientes (repositório em memória)", () => {
  it("cria nutriente e persiste no repositório", async () => {
    const { repository } = seedRepository();
    const context = createContext(repository, { createId: sequentialUuid(100) });

    const created = await createNutrientUseCase(
      { name: "Níquel", symbol: "Ni", category: "micronutriente" },
      context,
    );

    expect(created.symbol).toBe("Ni");
    expect(await getNutrientUseCase(created.id, context)).toEqual(created);
    expect((await listNutrientsUseCase(context))).toHaveLength(17);
  });

  it("lista nutrientes incluindo arquivados", async () => {
    const { repository, seed } = seedRepository();
    const zinc = seed.find((item) => item.symbol === "Zn");
    expect(zinc).toBeDefined();
    const context = createContext(repository, { now: sequentialClock("2026-12-07T14:00:00.000Z") });

    await archiveNutrientUseCase(zinc!.id, context);

    const listed = await listNutrientsUseCase(context);
    expect(listed).toHaveLength(16);
    expect(listed.find((item) => item.id === zinc!.id)?.isArchived).toBe(true);
  });

  it("busca nutriente por identificador", async () => {
    const { repository, seed } = seedRepository();
    const context = createContext(repository);
    const potassium = seed.find((item) => item.symbol === "K");

    expect(await getNutrientUseCase(potassium!.id, context)).toEqual(potassium);
  });

  it("edita nutriente válido e persiste alterações", async () => {
    const { repository, seed } = seedRepository();
    const context = createContext(repository, { now: sequentialClock("2026-12-07T15:00:00.000Z") });
    const sodium = seed.find((item) => item.symbol === "Na")!;

    const updated = await updateNutrientUseCase(
      sodium.id,
      { name: "Sódio disponível", category: "micronutriente" },
      context,
    );

    expect(updated.name).toBe("Sódio disponível");
    expect(updated.symbol).toBe("Na");
    expect(updated.atomicMass).toBe(sodium.atomicMass);
    expect(updated.updatedAt).toBe("2026-12-07T15:00:00.000Z");
    expect((await getNutrientUseCase(sodium.id, context)).name).toBe("Sódio disponível");
  });

  it("recusa nomes e símbolos duplicados na criação", async () => {
    const { repository } = seedRepository();
    const context = createContext(repository, { createId: sequentialUuid(200) });

    await expect(
      createNutrientUseCase(
        { name: "  phosphorus  ", symbol: "Ni", category: "micronutriente" },
        context,
      ),
    ).rejects.toThrowError(
      new DomainError(NutrientErrorCode.NAME_DUPLICATE, "A nutrient with this name already exists."),
    );

    await expect(
      createNutrientUseCase(
        { name: "Ferro extra", symbol: "fe", category: "micronutriente" },
        context,
      ),
    ).rejects.toThrowError(
      new DomainError(
        NutrientErrorCode.SYMBOL_DUPLICATE,
        "A nutrient with this chemical symbol already exists.",
      ),
    );
  });

  it("arquiva e desarquiva nutriente", async () => {
    const { repository, seed } = seedRepository();
    const context = createContext(repository, {
      now: sequentialClock("2026-12-07T16:00:00.000Z"),
    });
    const boron = seed.find((item) => item.symbol === "B")!;

    const archived = await archiveNutrientUseCase(boron.id, context);
    expect(archived.isArchived).toBe(true);

    const restored = await unarchiveNutrientUseCase(boron.id, {
      ...context,
      domain: { now: sequentialClock("2026-12-07T17:00:00.000Z") },
    });
    expect(restored.isArchived).toBe(false);
    expect(restored.id).toBe(boron.id);
    expect(restored.symbol).toBe("B");
    expect(restored.atomicMass).toBe(boron.atomicMass);
  });

  it("exclui nutriente sem referências", async () => {
    const { repository } = seedRepository();
    const createId = sequentialUuid(300);
    const context = createContext(repository, { createId });

    const nickel = await createNutrientUseCase(
      { name: "Níquel", symbol: "Ni", category: "micronutriente" },
      context,
    );
    await deleteNutrientUseCase(nickel.id, context);

    expect(await repository.findById(nickel.id)).toBeUndefined();
    expect((await listNutrientsUseCase(context))).toHaveLength(16);
  });

  it("recusa exclusão quando existem referências", async () => {
    const { repository, seed } = seedRepository();
    const context = createContext(repository);
    const phosphorus = seed.find((item) => item.symbol === "P")!;
    const referenced = new InMemoryNutrientRepository({
      initial: seed,
      referenceChecker: { isNutrientReferenced: (id) => id === phosphorus.id },
    });
    const referencedContext = createContext(referenced);

    await expect(deleteNutrientUseCase(phosphorus.id, referencedContext)).rejects.toThrowError(
      new ApplicationError(
        NutrientApplicationErrorCode.IN_USE,
        "This nutrient is in use and cannot be deleted.",
      ),
    );
    expect(await referenced.findById(phosphorus.id)).toBeDefined();
  });

  it("preserva imutabilidade de símbolo e massa atômica na edição", async () => {
    const { repository, seed } = seedRepository();
    const context = createContext(repository);
    const phosphorus = seed.find((item) => item.symbol === "P")!;

    await expect(
      updateNutrientUseCase(phosphorus.id, { symbol: "K" } as never, context),
    ).rejects.toThrowError(
      new DomainError(
        NutrientErrorCode.SYMBOL_IMMUTABLE,
        "The chemical symbol cannot be changed after creation.",
      ),
    );

    await expect(
      updateNutrientUseCase(phosphorus.id, { atomicMass: 31 } as never, context),
    ).rejects.toThrowError(
      new DomainError(
        NutrientErrorCode.ATOMIC_MASS_IMMUTABLE,
        "Atomic mass cannot be changed after creation.",
      ),
    );
  });

  it("falha para nutriente inexistente em busca, edição, arquivamento e exclusão", async () => {
    const repository = new InMemoryNutrientRepository();
    const context = createContext(repository);
    const missingId = "00000000-0000-4000-8000-000000000099";

    const notFound = new ApplicationError(
      NutrientApplicationErrorCode.NOT_FOUND,
      "Nutrient was not found.",
    );

    await expect(getNutrientUseCase(missingId, context)).rejects.toThrowError(notFound);
    await expect(updateNutrientUseCase(missingId, { name: "X" }, context)).rejects.toThrowError(
      notFound,
    );
    await expect(archiveNutrientUseCase(missingId, context)).rejects.toThrowError(notFound);
    await expect(unarchiveNutrientUseCase(missingId, context)).rejects.toThrowError(notFound);
    await expect(deleteNutrientUseCase(missingId, context)).rejects.toThrowError(notFound);
  });

  it("repositório expõe unicidade de nome e símbolo", async () => {
    const { repository, seed } = seedRepository();

    expect(await repository.isNameTaken("Phosphorus")).toBe(true);
    expect(await repository.isNameTaken("  phosphorus  ")).toBe(true);
    expect(await repository.isNameTaken("Cobalto")).toBe(false);
    expect(await repository.isSymbolTaken("Co")).toBe(true);

    expect(await repository.isSymbolTaken("Fe")).toBe(true);
    expect(await repository.isSymbolTaken("fe")).toBe(true);
    expect(await repository.isSymbolTaken("Ni")).toBe(false);

    const phosphorus = seed.find((item) => item.symbol === "P")!;
    expect(await repository.isNameTaken("Phosphorus", phosphorus.id)).toBe(false);
    expect(await repository.isSymbolTaken("P", phosphorus.id)).toBe(false);
  });
});