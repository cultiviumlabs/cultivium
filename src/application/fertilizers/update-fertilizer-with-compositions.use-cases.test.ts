import { describe, expect, it, vi } from "vitest";
import { createNutrientSeed } from "../../domain/nutrients";
import { P_FROM_P2O5_FACTOR } from "../../domain/fertilizer-compositions";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRegistrationRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-registration-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { ApplicationError } from "../shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../fertilizer-compositions/fertilizer-composition-errors";
import {
  archiveNutrientUseCase,
  type NutrientUseCaseContext,
} from "../nutrients";
import {
  createFertilizerWithCompositionsUseCase,
  FertilizerApplicationErrorCode,
  updateFertilizerWithCompositionsUseCase,
  type UpdateFertilizerWithCompositionsContext,
} from "./index";
import { DEFAULT_SOLID_PACKAGE } from "../../domain/fertilizers/fertilizer-test-fixtures";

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

function createContext() {
  const nutrients = createNutrientSeed({
    createId: sequentialUuid(),
    now: sequentialClock(),
  });
  const nutrientBySymbol = (symbol: string) => {
    const nutrient = nutrients.find((item) => item.symbol === symbol);
    if (nutrient === undefined) {
      throw new Error(`Missing nutrient ${symbol}`);
    }
    return nutrient;
  };
  const nutrientRepository = new InMemoryNutrientRepository({
    initial: nutrients,
  });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const fertilizerRepository = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(compositionRepository, {
      hasPlanningUsage: () => false,
    }),
  });
  const registration = new InMemoryFertilizerRegistrationRepository(
    fertilizerRepository,
    compositionRepository,
  );

  const context: UpdateFertilizerWithCompositionsContext = {
    fertilizerRepository,
    compositionRepository,
    nutrientRepository,
    registration,
    fertilizerDomain: { createId: sequentialUuid(40), now: sequentialClock("2026-12-07T13:00:00.000Z") },
    compositionDomain: { createId: sequentialUuid(100) },
  };

  const nutrientContext: NutrientUseCaseContext = {
    repository: nutrientRepository,
    domain: { now: sequentialClock("2026-12-07T14:00:00.000Z") },
  };

  return {
    context,
    nutrientContext,
    compositionRepository,
    fertilizerRepository,
    registration,
    nutrientBySymbol,
  };
}

describe("updateFertilizerWithCompositionsUseCase", () => {
  it("updates fertilizer details and keeps composition identifiers", async () => {
    const { context, compositionRepository, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Starter blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 10,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );
    const compositionId = created.compositions[0]!.id;
    const clock = sequentialClock("2026-12-07T15:00:00.000Z");

    const result = await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        name: "Starter blend updated",
        description: "Notes",
        compositions: [
          {
            id: compositionId,
            nutrientId: phosphorus.id,
            declaredValue: 12,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      { ...context, fertilizerDomain: { ...context.fertilizerDomain, now: clock } },
    );

    expect(result.fertilizer.name).toBe("Starter blend updated");
    expect(result.fertilizer.description).toBe("Notes");
    expect(result.compositions).toHaveLength(1);
    expect(result.compositions[0]!.id).toBe(compositionId);
    expect(result.compositions[0]!.declaredValue).toBe(12);
    const reloaded = await compositionRepository.findById(compositionId);
    expect(reloaded?.declaredValue).toBe(12);
  });

  it("skips persistence when nothing changed", async () => {
    const { context, registration } = createContext();
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "No-op blend",
        compositions: [],
      },
      context,
    );
    const syncUpdate = vi.spyOn(registration, "syncUpdate");

    const result = await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        name: created.fertilizer.name,
        description: null,
        packageQuantityValue: created.fertilizer.packageQuantityValue,
        netWeightGrams: created.fertilizer.netWeightGrams,
        compositions: [],
      },
      context,
    );

    expect(syncUpdate).not.toHaveBeenCalled();
    expect(result.fertilizer).toBe(created.fertilizer);
  });

  it("synchronizes add, update, and remove in one save", async () => {
    const { context, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const potassium = nutrientBySymbol("K");
    const nitrogen = nutrientBySymbol("N");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Sync blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 5,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
          {
            nutrientId: potassium.id,
            declaredValue: 3,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "K",
          },
        ],
      },
      context,
    );

    const phosphorusId = created.compositions[0]!.id;

    const result = await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        compositions: [
          {
            id: phosphorusId,
            nutrientId: phosphorus.id,
            declaredValue: 7,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
          {
            nutrientId: nitrogen.id,
            declaredValue: 1,
            concentrationBase: "G_PER_L",
            chemicalForm: "N",
          },
        ],
      },
      context,
    );

    expect(result.compositions).toHaveLength(2);
    expect(result.compositions.some((item) => item.id === phosphorusId)).toBe(true);
    expect(result.compositions.some((item) => item.nutrientId === nitrogen.id)).toBe(true);
    expect(result.compositions.some((item) => item.nutrientId === potassium.id)).toBe(false);
  });

  it("recalculates normalized values after composition changes", async () => {
    const { context, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Normalize blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 10,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P2O5",
          },
        ],
      },
      context,
    );
    const compositionId = created.compositions[0]!.id;

    const result = await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        compositions: [
          {
            id: compositionId,
            nutrientId: phosphorus.id,
            declaredValue: 20,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P2O5",
          },
        ],
      },
      context,
    );

    expect(result.compositions[0]!.normalizedValue).toBeCloseTo(
      20 * P_FROM_P2O5_FACTOR,
      NUMERIC_TOLERANCE,
    );
  });

  it("rejects duplicate nutrients and unknown composition ids", async () => {
    const { context, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Validation blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 5,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );

    await expect(
      updateFertilizerWithCompositionsUseCase(
        created.fertilizer.id,
        {
          compositions: [
            {
              id: created.compositions[0]!.id,
              nutrientId: phosphorus.id,
              declaredValue: 5,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
            {
              nutrientId: phosphorus.id,
              declaredValue: 2,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
          ],
        },
        context,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      ),
    );

    await expect(
      updateFertilizerWithCompositionsUseCase(
        created.fertilizer.id,
        {
          compositions: [
            {
              id: "00000000-0000-4000-8000-000000009999",
              nutrientId: phosphorus.id,
              declaredValue: 5,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
          ],
        },
        context,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NOT_FOUND,
        "Composition declaration was not found.",
      ),
    );
  });

  it("blocks new declarations with archived nutrients but keeps existing archived declarations", async () => {
    const { context, nutrientContext, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const potassium = nutrientBySymbol("K");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Archived nutrient blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 5,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );
    await archiveNutrientUseCase(phosphorus.id, nutrientContext);

    await expect(
      updateFertilizerWithCompositionsUseCase(
        created.fertilizer.id,
        {
          compositions: [
            {
              id: created.compositions[0]!.id,
              nutrientId: phosphorus.id,
              declaredValue: 5,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
            {
              nutrientId: phosphorus.id,
              declaredValue: 2,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P2O5",
            },
          ],
        },
        context,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      ),
    );

    await archiveNutrientUseCase(potassium.id, nutrientContext);

    await expect(
      updateFertilizerWithCompositionsUseCase(
        created.fertilizer.id,
        {
          compositions: [
            {
              id: created.compositions[0]!.id,
              nutrientId: phosphorus.id,
              declaredValue: 5,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
            {
              nutrientId: potassium.id,
              declaredValue: 2,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "K",
            },
          ],
        },
        context,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
        "Archived nutrients cannot be used in new composition declarations.",
      ),
    );

    const preserved = await updateFertilizerWithCompositionsUseCase(
      created.fertilizer.id,
      {
        compositions: [
          {
            id: created.compositions[0]!.id,
            nutrientId: phosphorus.id,
            declaredValue: 6,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );

    expect(preserved.compositions[0]!.declaredValue).toBe(6);
  });

  it("rejects duplicate fertilizer names", async () => {
    const { context } = createContext();
    const first = await createFertilizerWithCompositionsUseCase(
      { ...DEFAULT_SOLID_PACKAGE, name: "Original name", compositions: [] },
      context,
    );
    const second = await createFertilizerWithCompositionsUseCase(
      { ...DEFAULT_SOLID_PACKAGE, name: "Another product", compositions: [] },
      { ...context, fertilizerDomain: { ...context.fertilizerDomain, createId: sequentialUuid(60) } },
    );

    await expect(
      updateFertilizerWithCompositionsUseCase(
        second.fertilizer.id,
        { name: first.fertilizer.name, compositions: [] },
        context,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerApplicationErrorCode.NAME_DUPLICATE,
        "A fertilizer with this name already exists.",
      ),
    );
  });

  it("does not persist partial updates when synchronization fails", async () => {
    const { context, registration, compositionRepository, nutrientBySymbol } = createContext();
    const phosphorus = nutrientBySymbol("P");
    const created = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Rollback blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 5,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P",
          },
        ],
      },
      context,
    );

    vi.spyOn(registration, "syncUpdate").mockRejectedValueOnce(new Error("transaction failed"));

    await expect(
      updateFertilizerWithCompositionsUseCase(
        created.fertilizer.id,
        { name: "Broken save", compositions: [] },
        context,
      ),
    ).rejects.toThrow("transaction failed");

    const fertilizer = await context.fertilizerRepository.findById(created.fertilizer.id);
    expect(fertilizer?.name).toBe("Rollback blend");
    expect(await compositionRepository.findByFertilizerId(created.fertilizer.id)).toHaveLength(1);
  });
});