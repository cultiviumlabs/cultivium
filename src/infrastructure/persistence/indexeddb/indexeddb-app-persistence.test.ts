import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../../application/fertilizers/fertilizer-errors";
import { FertilizerCompositionApplicationErrorCode } from "../../../application/fertilizer-compositions/fertilizer-composition-errors";
import { NutrientApplicationErrorCode } from "../../../application/nutrients/nutrient-errors";
import { P_FROM_P2O5_FACTOR } from "../../../domain/fertilizer-compositions";
import {
  archiveNutrientUseCase,
} from "../../../application/nutrients";
import { addFertilizerCompositionUseCase } from "../../../application/fertilizer-compositions";
import { resolveDosageSnapshotDependencies } from "../../../domain/dosage-snapshots/dosage-snapshot";
import { DEFAULT_SOLID_PACKAGE } from "../../../domain/fertilizers/fertilizer-test-fixtures";
import {
  createFertilizerUseCase,
  createFertilizerWithCompositionsUseCase,
  deleteFertilizerUseCase,
  updateFertilizerWithCompositionsUseCase,
} from "../../../application/fertilizers";
import { deleteFertilizerContextFromPersistence } from "../../../application/fertilizers/fertilizer-delete-test-helpers";
import { addFertilizerToProgramUseCase } from "../../../application/nutrition-programs/add-fertilizer-to-program";
import { createNutritionProgramUseCase } from "../../../application/nutrition-programs/create-nutrition-program";
import { createAppServices } from "../../../composition/create-app-services";
import { bootstrapApp } from "../../../composition/bootstrap-app";
import { BootstrapErrorCode } from "../../../composition/bootstrap-errors";
import { IndexedDbError } from "./idb-errors";
import { IndexedDbFertilizerCompositionRepository } from "./indexeddb-fertilizer-composition-repository";
import { IndexedDbFertilizerRepository } from "./indexeddb-fertilizer-repository";
import {
  initializeAppPersistence,
  resetAppPersistenceSingleton,
} from "./initialize-app-persistence";
import { deleteNutrientDatabase } from "./open-database";

const NUMERIC_TOLERANCE = 1e-9;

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

describe("IndexedDB application persistence", () => {
  let dbName: string;
  const seedDeps = {
    createId: sequentialUuid(),
    now: sequentialClock(),
  };

  beforeEach(() => {
    resetAppPersistenceSingleton();
    dbName = createIsolatedDbName();
  });

  async function openPersistence() {
    return initializeAppPersistence({ dbName, seedDependencies: seedDeps });
  }

  it("persists fertilizers across reconnect with unique names", async () => {
    const first = await openPersistence();
    const fertilizer = await createFertilizerUseCase(
      { name: "  MAP blend  ", ...DEFAULT_SOLID_PACKAGE },
      {
        repository: first.fertilizerRepository,
        domain: { createId: sequentialUuid(40), now: sequentialClock() },
      },
    );
    first.db.close();

    resetAppPersistenceSingleton(dbName);
    const second = await openPersistence();
    const loaded = await second.fertilizerRepository.findById(fertilizer.id);
    expect(loaded?.name).toBe("MAP blend");

    await expect(
      createFertilizerUseCase(
        { name: "map blend", ...DEFAULT_SOLID_PACKAGE },
        {
          repository: second.fertilizerRepository,
          domain: { createId: sequentialUuid(41), now: sequentialClock() },
        },
      ),
    ).rejects.toMatchObject({
      code: FertilizerApplicationErrorCode.NAME_DUPLICATE,
    });

    second.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("manages composition CRUD, pair uniqueness, and nutrient references", async () => {
    const persistence = await openPersistence();
    const fertilizer = await createFertilizerUseCase(
      { name: "Solution", ...DEFAULT_SOLID_PACKAGE },
      {
        repository: persistence.fertilizerRepository,
        domain: { createId: sequentialUuid(50), now: sequentialClock() },
      },
    );
    const phosphorus = (await persistence.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    const composition = await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P2O5",
      },
      {
        compositionRepository: persistence.fertilizerCompositionRepository,
        fertilizerRepository: persistence.fertilizerRepository,
        nutrientRepository: persistence.nutrientRepository,
        domain: { createId: sequentialUuid(60) },
      },
    );

    expect(Math.abs(composition.normalizedValue - 10 * P_FROM_P2O5_FACTOR)).toBeLessThan(
      NUMERIC_TOLERANCE,
    );

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: fertilizer.id,
          nutrientId: phosphorus.id,
          declaredValue: 5,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
        {
          compositionRepository: persistence.fertilizerCompositionRepository,
          fertilizerRepository: persistence.fertilizerRepository,
          nutrientRepository: persistence.nutrientRepository,
          domain: { createId: sequentialUuid(61) },
        },
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      ),
    );

    expect(await persistence.nutrientRepository.hasReferences(phosphorus.id)).toBe(true);

    await archiveNutrientUseCase(phosphorus.id, {
      repository: persistence.nutrientRepository,
      domain: { now: sequentialClock("2026-12-07T15:00:00.000Z") },
    });

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: fertilizer.id,
          nutrientId: phosphorus.id,
          declaredValue: 1,
          concentrationBase: "G_PER_L",
          chemicalForm: "P",
        },
        {
          compositionRepository: persistence.fertilizerCompositionRepository,
          fertilizerRepository: persistence.fertilizerRepository,
          nutrientRepository: persistence.nutrientRepository,
          domain: { createId: sequentialUuid(62) },
        },
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
        "Archived nutrients cannot be used in new composition declarations.",
      ),
    );

    await deleteFertilizerUseCase(
      fertilizer.id,
      deleteFertilizerContextFromPersistence(persistence),
    );
    expect(await persistence.fertilizerRepository.findById(fertilizer.id)).toBeUndefined();
    expect(await persistence.fertilizerCompositionRepository.findById(composition.id)).toBeUndefined();
    expect(await persistence.nutrientRepository.hasReferences(phosphorus.id)).toBe(false);

    persistence.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("cascade-deletes fertilizer with composition and program dosage", async () => {
    const persistence = await openPersistence();
    const fertilizer = await createFertilizerUseCase(
      { name: "Program blend", ...DEFAULT_SOLID_PACKAGE },
      {
        repository: persistence.fertilizerRepository,
        domain: { createId: sequentialUuid(70), now: sequentialClock() },
      },
    );
    const phosphorus = (await persistence.nutrientRepository.list()).find((n) => n.symbol === "P")!;
    await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      {
        compositionRepository: persistence.fertilizerCompositionRepository,
        fertilizerRepository: persistence.fertilizerRepository,
        nutrientRepository: persistence.nutrientRepository,
        domain: { createId: sequentialUuid(71) },
      },
    );

    const programContext = {
      programRepository: persistence.nutritionProgramRepository,
      weekRepository: persistence.weekRepository,
      recipeRepository: persistence.recipeRepository,
      dosageRepository: persistence.dosageRepository,
      snapshotRepository: persistence.dosageSnapshotRepository,
      fertilizerRepository: persistence.fertilizerRepository,
      compositionRepository: persistence.fertilizerCompositionRepository,
      priceRepository: persistence.fertilizerPriceRepository,
      snapshotDomain: resolveDosageSnapshotDependencies(seedDeps),
      domain: seedDeps,
    };
    const program = await createNutritionProgramUseCase({ name: "Tomato" }, programContext);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, programContext);

    expect((await persistence.dosageRepository.listByFertilizer(fertilizer.id)).length).toBeGreaterThan(
      0,
    );

    await deleteFertilizerUseCase(
      fertilizer.id,
      deleteFertilizerContextFromPersistence(persistence),
    );

    expect(await persistence.fertilizerRepository.findById(fertilizer.id)).toBeUndefined();
    expect(await persistence.dosageRepository.listByFertilizer(fertilizer.id)).toHaveLength(0);
    expect(await persistence.dosageSnapshotRepository.listByFertilizerId(fertilizer.id)).toHaveLength(
      0,
    );

    persistence.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("reports legacy migration status from bootstrap startup info", async () => {
    const result = await bootstrapApp({
      dbName,
      seedDependencies: seedDeps,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(
      ["skipped", "migrated", "awaiting_confirmation"].includes(
        result.services.startup.legacyMigration.kind,
      ),
    ).toBe(true);
  });

  it("blocks deletion of nutrients referenced by compositions after archive", async () => {
    const persistence = await openPersistence();
    const fertilizer = await createFertilizerUseCase(
      { name: "Holder", ...DEFAULT_SOLID_PACKAGE },
      {
        repository: persistence.fertilizerRepository,
        domain: { createId: sequentialUuid(70), now: sequentialClock() },
      },
    );
    const boron = (await persistence.nutrientRepository.list()).find((n) => n.symbol === "B")!;

    await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: boron.id,
        declaredValue: 0.2,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "ELEMENTAL",
      },
      {
        compositionRepository: persistence.fertilizerCompositionRepository,
        fertilizerRepository: persistence.fertilizerRepository,
        nutrientRepository: persistence.nutrientRepository,
        domain: { createId: sequentialUuid(71) },
      },
    );

    await archiveNutrientUseCase(boron.id, {
      repository: persistence.nutrientRepository,
      domain: { now: sequentialClock("2026-12-07T16:00:00.000Z") },
    });

    const services = createAppServices(persistence);
    await expect(services.nutrients.delete(boron.id)).rejects.toThrowError(
      new ApplicationError(
        NutrientApplicationErrorCode.IN_USE,
        "This nutrient is in use and cannot be deleted.",
      ),
    );

    persistence.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("uses production IndexedDB repositories from bootstrap composition", async () => {
    const result = await bootstrapApp({
      dbName,
      seedDependencies: seedDeps,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.services.nutrients).toBeDefined();
    expect(result.services.fertilizers).toBeDefined();
    expect(result.services.fertilizerCompositions).toBeDefined();
    expect(result.services.localBackup).toBeDefined();
    expect(result.services.dosages).toBeDefined();

    const persistence = await openPersistence();
    expect(persistence.fertilizerRepository).toBeInstanceOf(IndexedDbFertilizerRepository);
    expect(persistence.fertilizerCompositionRepository).toBeInstanceOf(
      IndexedDbFertilizerCompositionRepository,
    );

    persistence.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("atomically updates fertilizer and composition declarations in IndexedDB", async () => {
    const persistence = await openPersistence();
    const context = {
      fertilizerRepository: persistence.fertilizerRepository,
      compositionRepository: persistence.fertilizerCompositionRepository,
      nutrientRepository: persistence.nutrientRepository,
      registration: persistence.fertilizerRegistrationRepository,
      fertilizerDomain: { createId: sequentialUuid(70), now: sequentialClock() },
      compositionDomain: { createId: sequentialUuid(80) },
    };
    const phosphorus = (await persistence.nutrientRepository.list()).find((n) => n.symbol === "P")!;
    const created = await createFertilizerWithCompositionsUseCase(
      {
        name: "Indexed blend",
        packageQuantityValue: 1000,
        netWeightGrams: 1000,
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 4,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );
    const compositionId = created.compositions[0]!.id;

    await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        name: "Indexed blend revised",
        compositions: [
          {
            id: compositionId,
            nutrientId: phosphorus.id,
            declaredValue: 9,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );

    persistence.db.close();
    resetAppPersistenceSingleton(dbName);
    const reopened = await openPersistence();
    const fertilizer = await reopened.fertilizerRepository.findById(created.fertilizer.id);
    const compositions = await reopened.fertilizerCompositionRepository.findByFertilizerId(
      created.fertilizer.id,
    );

    expect(fertilizer?.name).toBe("Indexed blend revised");
    expect(compositions).toHaveLength(1);
    expect(compositions[0]?.id).toBe(compositionId);
    expect(compositions[0]?.declaredValue).toBe(9);

    reopened.db.close();
    await deleteNutrientDatabase({ dbName });
  });

  it("maps bootstrap failures to stable codes", async () => {
    const failingFactory = {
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

    const result = await bootstrapApp({
      dbName: createIsolatedDbName(),
      factory: failingFactory,
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error.code).toBe(BootstrapErrorCode.STORAGE_INIT_FAILED);
    expect(new IndexedDbError("x").code).toBeDefined();
  });
});