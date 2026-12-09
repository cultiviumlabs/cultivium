import { describe, expect, it } from "vitest";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions";
import { DomainError } from "../../domain/shared/domain-error";
import { FertilizerErrorCode } from "../../domain/fertilizers/fertilizer";
import { DEFAULT_SOLID_PACKAGE } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { ApplicationError } from "../shared/application-error";
import {
  archiveFertilizerUseCase,
  createFertilizerUseCase,
  deleteFertilizerUseCase,
  FertilizerApplicationErrorCode,
  getFertilizerUseCase,
  listFertilizersUseCase,
  unarchiveFertilizerUseCase,
  updateFertilizerUseCase,
  type DeleteFertilizerUseCaseContext,
  type FertilizerUseCaseContext,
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

function wiredFertilizerRepository() {
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const repository = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(compositionRepository, {
      hasPlanningUsage: () => false,
    }),
  });
  return { repository, compositionRepository };
}

function createContext(repository: InMemoryFertilizerRepository): FertilizerUseCaseContext {
  return {
    repository,
    domain: { createId: sequentialUuid(), now: sequentialClock() },
  };
}

function createDeleteContext(
  repository: InMemoryFertilizerRepository,
  compositionRepository: InMemoryFertilizerCompositionRepository,
): DeleteFertilizerUseCaseContext {
  return {
    repository,
    compositionRepository,
    domain: { createId: sequentialUuid(), now: sequentialClock() },
  };
}

describe("fertilizer use cases (in-memory repository)", () => {
  it("creates and retrieves a fertilizer", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);

    const created = await createFertilizerUseCase({ name: "MAP", ...DEFAULT_SOLID_PACKAGE }, context);

    expect(created.name).toBe("MAP");
    expect(await getFertilizerUseCase(created.id, context)).toEqual(created);
  });

  it("lists fertilizers", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);
    await createFertilizerUseCase({ name: "A", ...DEFAULT_SOLID_PACKAGE }, context);
    await createFertilizerUseCase(
      { name: "B", ...DEFAULT_SOLID_PACKAGE },
      { ...context, domain: { ...context.domain, createId: sequentialUuid(10) } },
    );

    expect(await listFertilizersUseCase(context)).toHaveLength(2);
  });

  it("updates a fertilizer", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);
    const fertilizer = await createFertilizerUseCase({ name: "Original", ...DEFAULT_SOLID_PACKAGE }, context);

    const updated = await updateFertilizerUseCase(
      fertilizer.id,
      {
        name: "Renamed",
        physicalState: "LIQUID",
        packageQuantityValue: 1000,
        packageQuantityUnit: "ML",
        netWeightGrams: 1100,
      },
      { ...context, domain: { now: sequentialClock("2026-12-07T13:00:00.000Z") } },
    );

    expect(updated.name).toBe("Renamed");
    expect(updated.netWeightGrams).toBe(1100);
    expect(updated.updatedAt).toBe("2026-12-07T13:00:00.000Z");
  });

  it("archives and unarchives", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);
    const fertilizer = await createFertilizerUseCase({ name: "Stock", ...DEFAULT_SOLID_PACKAGE }, context);

    const archived = await archiveFertilizerUseCase(fertilizer.id, context);
    expect(archived.isArchived).toBe(true);

    const restored = await unarchiveFertilizerUseCase(fertilizer.id, context);
    expect(restored.isArchived).toBe(false);
  });

  it("rejects duplicate names", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);
    await createFertilizerUseCase({ name: "Unique blend", ...DEFAULT_SOLID_PACKAGE }, context);

    await expect(
      createFertilizerUseCase(
        { name: "  UNIQUE BLEND  ", ...DEFAULT_SOLID_PACKAGE },
        { ...context, domain: { createId: sequentialUuid(5) } },
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerApplicationErrorCode.NAME_DUPLICATE,
        "A fertilizer with this name already exists.",
      ),
    );
  });

  it("blocks delete when composition declarations exist", async () => {
    const { repository, compositionRepository } = wiredFertilizerRepository();
    const context = createContext(repository);
    const deleteContext = createDeleteContext(repository, compositionRepository);
    const fertilizer = await createFertilizerUseCase({ name: "Referenced", ...DEFAULT_SOLID_PACKAGE }, context);

    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: "10000000-0000-4000-8000-000000000099",
        nutrientSymbol: "P",
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      { createId: sequentialUuid(20) },
    );
    await compositionRepository.insert(composition);

    await expect(deleteFertilizerUseCase(fertilizer.id, deleteContext)).rejects.toThrowError(
      new ApplicationError(
        FertilizerApplicationErrorCode.IN_USE,
        "This fertilizer is in use and cannot be deleted.",
      ),
    );
    expect(await repository.findById(fertilizer.id)).toBeDefined();
  });

  it("allows delete without references", async () => {
    const { repository, compositionRepository } = wiredFertilizerRepository();
    const context = createContext(repository);
    const deleteContext = createDeleteContext(repository, compositionRepository);
    const fertilizer = await createFertilizerUseCase({ name: "Disposable", ...DEFAULT_SOLID_PACKAGE }, context);

    await deleteFertilizerUseCase(fertilizer.id, deleteContext);
    expect(await repository.findById(fertilizer.id)).toBeUndefined();
  });

  it("isolates data between repository instances", async () => {
    const first = wiredFertilizerRepository();
    const second = wiredFertilizerRepository();
    await createFertilizerUseCase(
      { name: "Only first", ...DEFAULT_SOLID_PACKAGE },
      createContext(first.repository),
    );

    expect(await listFertilizersUseCase(createContext(first.repository))).toHaveLength(1);
    expect(await listFertilizersUseCase(createContext(second.repository))).toHaveLength(0);
  });

  it("validates required name through domain on create", async () => {
    const { repository } = wiredFertilizerRepository();
    const context = createContext(repository);

    await expect(
      createFertilizerUseCase({ name: "   ", ...DEFAULT_SOLID_PACKAGE }, context),
    ).rejects.toThrowError(
      new DomainError(FertilizerErrorCode.NAME_REQUIRED, "Fertilizer name is required."),
    );
  });
});