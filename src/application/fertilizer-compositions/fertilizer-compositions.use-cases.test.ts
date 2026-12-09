import { describe, expect, it } from "vitest";
import { createNutrientSeed } from "../../domain/nutrients";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { P_FROM_P2O5_FACTOR } from "../../domain/fertilizer-compositions";
import { ApplicationError } from "../shared/application-error";
import {
  archiveNutrientUseCase,
  type NutrientUseCaseContext,
} from "../nutrients";
import { createFertilizerUseCase, deleteFertilizerUseCase, type FertilizerUseCaseContext } from "../fertilizers";
import { buildDeleteFertilizerUseCaseContext } from "../fertilizers/fertilizer-delete-test-helpers";
import {
  addFertilizerCompositionUseCase,
  FertilizerCompositionApplicationErrorCode,
  listFertilizerCompositionsUseCase,
  removeFertilizerCompositionUseCase,
  updateFertilizerCompositionUseCase,
  type FertilizerCompositionUseCaseContext,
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

function createStack() {
  const nutrientRepository = new InMemoryNutrientRepository({
    initial: createNutrientSeed({ createId: sequentialUuid(), now: sequentialClock() }),
  });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const fertilizerRepository = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(compositionRepository, {
      hasPlanningUsage: () => false,
    }),
  });

  const fertilizerContext: FertilizerUseCaseContext = {
    repository: fertilizerRepository,
    domain: { createId: sequentialUuid(50), now: sequentialClock() },
  };

  const nutrientContext: NutrientUseCaseContext = {
    repository: nutrientRepository,
    domain: { now: sequentialClock("2026-12-07T14:00:00.000Z") },
  };

  const compositionContext: FertilizerCompositionUseCaseContext = {
    compositionRepository,
    fertilizerRepository,
    nutrientRepository,
    domain: { createId: sequentialUuid(100) },
  };

  return {
    fertilizerRepository,
    compositionRepository,
    nutrientRepository,
    fertilizerContext,
    nutrientContext,
    compositionContext,
  };
}

describe("fertilizer composition use cases", () => {
  it("adds a valid composition and lists by fertilizer", async () => {
    const stack = createStack();
    const fertilizer = await createFertilizerUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Blend" }, stack.fertilizerContext);
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    const composition = await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 12,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P",
      },
      stack.compositionContext,
    );

    const listed = await listFertilizerCompositionsUseCase(fertilizer.id, stack.compositionContext);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.id).toBe(composition.id);
  });

  it("rejects duplicate fertilizer and nutrient pair", async () => {
    const stack = createStack();
    const fertilizer = await createFertilizerUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Dup" }, stack.fertilizerContext);
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 1,
        concentrationBase: "G_PER_L",
        chemicalForm: "P",
      },
      stack.compositionContext,
    );

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: fertilizer.id,
          nutrientId: phosphorus.id,
          declaredValue: 2,
          concentrationBase: "G_PER_L",
          chemicalForm: "P",
        },
        { ...stack.compositionContext, domain: { createId: sequentialUuid(200) } },
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
        "This fertilizer already has a composition declaration for this nutrient.",
      ),
    );
  });

  it("rejects missing fertilizer or nutrient references", async () => {
    const stack = createStack();
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: "00000000-0000-4000-8000-000000000099",
          nutrientId: phosphorus.id,
          declaredValue: 1,
          concentrationBase: "G_PER_L",
          chemicalForm: "P",
        },
        stack.compositionContext,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.FERTILIZER_NOT_FOUND,
        "Fertilizer was not found.",
      ),
    );
  });

  it("rejects archived nutrients for new declarations", async () => {
    const stack = createStack();
    const fertilizer = await createFertilizerUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Strict" }, stack.fertilizerContext);
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    await archiveNutrientUseCase(phosphorus.id, stack.nutrientContext);

    await expect(
      addFertilizerCompositionUseCase(
        {
          fertilizerId: fertilizer.id,
          nutrientId: phosphorus.id,
          declaredValue: 1,
          concentrationBase: "G_PER_L",
          chemicalForm: "P",
        },
        stack.compositionContext,
      ),
    ).rejects.toThrowError(
      new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NUTRIENT_ARCHIVED,
        "Archived nutrients cannot be used in new composition declarations.",
      ),
    );
  });

  it("updates declaration and recalculates normalized values", async () => {
    const stack = createStack();
    const fertilizer = await createFertilizerUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Update" }, stack.fertilizerContext);
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    const created = await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 10,
        concentrationBase: "PERCENT_MASS_MASS",
        chemicalForm: "P2O5",
      },
      stack.compositionContext,
    );

    const updated = await updateFertilizerCompositionUseCase(
      created.id,
      { declaredValue: 20 },
      stack.compositionContext,
    );

    expect(Math.abs(updated.normalizedValue - 20 * P_FROM_P2O5_FACTOR)).toBeLessThan(
      NUMERIC_TOLERANCE,
    );
    expect(updated.declaredValue).toBe(20);
  });

  it("removes composition but keeps fertilizer", async () => {
    const stack = createStack();
    const fertilizer = await createFertilizerUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Keep" }, stack.fertilizerContext);
    const phosphorus = (await stack.nutrientRepository.list()).find((n) => n.symbol === "P")!;

    const composition = await addFertilizerCompositionUseCase(
      {
        fertilizerId: fertilizer.id,
        nutrientId: phosphorus.id,
        declaredValue: 1,
        concentrationBase: "G_PER_L",
        chemicalForm: "P",
      },
      stack.compositionContext,
    );

    await removeFertilizerCompositionUseCase(composition.id, stack.compositionContext);
    expect(await stack.compositionRepository.findById(composition.id)).toBeUndefined();
    expect(await stack.fertilizerRepository.findById(fertilizer.id)).toBeDefined();
    await deleteFertilizerUseCase(
      fertilizer.id,
      buildDeleteFertilizerUseCaseContext({
        ...stack.fertilizerContext,
        compositionRepository: stack.compositionRepository,
      }),
    );
  });
});