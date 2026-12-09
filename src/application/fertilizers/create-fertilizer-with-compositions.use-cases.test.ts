import { describe, expect, it, vi } from "vitest";
import { createNutrientSeed } from "../../domain/nutrients";
import { P_FROM_P2O5_FACTOR } from "../../domain/fertilizer-compositions";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRegistrationRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-registration-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { ApplicationError } from "../shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../fertilizer-compositions/fertilizer-composition-errors";
import {
  createFertilizerWithCompositionsUseCase,
  FertilizerApplicationErrorCode,
  type CreateFertilizerWithCompositionsContext,
} from "./index";
import { DEFAULT_SOLID_PACKAGE } from "../../domain/fertilizers/fertilizer-test-fixtures";

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function createContext(
  registration?: CreateFertilizerWithCompositionsContext["registration"],
): CreateFertilizerWithCompositionsContext {
  const nutrientRepository = new InMemoryNutrientRepository({
    initial: createNutrientSeed({ createId: sequentialUuid(), now: () => new Date("2026-12-07T12:00:00.000Z") }),
  });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const fertilizerRepository = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(compositionRepository, {
      hasPlanningUsage: () => false,
    }),
  });

  return {
    fertilizerRepository,
    compositionRepository,
    nutrientRepository,
    registration:
      registration ??
      new InMemoryFertilizerRegistrationRepository(fertilizerRepository, compositionRepository),
    fertilizerDomain: { createId: sequentialUuid(20), now: () => new Date("2026-12-07T12:01:00.000Z") },
    compositionDomain: { createId: sequentialUuid(100) },
  };
}

describe("createFertilizerWithCompositionsUseCase", () => {
  it("persists optional aqueous solution metadata", async () => {
    const context = createContext();
    const result = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "Labeled solid",
        aqueousSolutionPhOnePercent: 6.25,
        aqueousSolutionConductivityMicrosiemensPerCm: 800,
        waterSolubilityGramsPerLiterAt20C: 120,
      },
      context,
    );

    expect(result.fertilizer.aqueousSolutionPhOnePercent).toBe(6.25);
    expect(result.fertilizer.aqueousSolutionConductivityMicrosiemensPerCm).toBe(800);
    expect(result.fertilizer.waterSolubilityGramsPerLiterAt20C).toBe(120);
  });

  it("creates a fertilizer without composition declarations", async () => {
    const context = createContext();
    const result = await createFertilizerWithCompositionsUseCase(
      { ...DEFAULT_SOLID_PACKAGE, name: " Water only " },
      context,
    );

    expect(result.fertilizer.name).toBe("Water only");
    expect(result.compositions).toEqual([]);
    expect(await context.fertilizerRepository.findById(result.fertilizer.id)).toEqual(
      result.fertilizer,
    );
  });

  it("creates a fertilizer with multiple composition declarations", async () => {
    const context = createContext();
    const listed = await context.nutrientRepository.list();
    const phosphorus = listed.find((item) => item.symbol === "P")!;
    const potassium = listed.find((item) => item.symbol === "K")!;

    const result = await createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
        name: "NPK blend",
        compositions: [
          {
            nutrientId: phosphorus.id,
            declaredValue: 10,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "P2O5",
          },
          {
            nutrientId: potassium.id,
            declaredValue: 5,
            concentrationBase: "G_PER_L",
            chemicalForm: "K2O",
          },
        ],
      },
      context,
    );

    expect(result.compositions).toHaveLength(2);
    expect(result.compositions[0]?.fertilizerId).toBe(result.fertilizer.id);
    expect(result.compositions[0]?.normalizedValue).toBeCloseTo(10 * P_FROM_P2O5_FACTOR, 9);

    const persisted = await context.compositionRepository.findByFertilizerId(result.fertilizer.id);
    expect(persisted).toHaveLength(2);
  });

  it("rejects duplicate fertilizer names", async () => {
    const context = createContext();
    await createFertilizerWithCompositionsUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "Unique" }, context);

    await expect(
      createFertilizerWithCompositionsUseCase({ ...DEFAULT_SOLID_PACKAGE, name: "unique" }, context),
    ).rejects.toMatchObject({
      code: FertilizerApplicationErrorCode.NAME_DUPLICATE,
    } satisfies Partial<ApplicationError>);
  });

  it("rejects duplicate nutrients in the same request", async () => {
    const context = createContext();
    const phosphorus = (await context.nutrientRepository.list()).find((item) => item.symbol === "P")!;

    await expect(
      createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
          name: "Invalid blend",
          compositions: [
            {
              nutrientId: phosphorus.id,
              declaredValue: 1,
              concentrationBase: "G_PER_L",
              chemicalForm: "P",
            },
            {
              nutrientId: phosphorus.id,
              declaredValue: 2,
              concentrationBase: "G_PER_L",
              chemicalForm: "P",
            },
          ],
        },
        context,
      ),
    ).rejects.toMatchObject({
      code: FertilizerCompositionApplicationErrorCode.DUPLICATE_NUTRIENT,
    });
  });

  it("does not leave a fertilizer persisted when registration fails", async () => {
    const context = createContext();
    const registration = {
      register: vi.fn(async () => {
        throw new ApplicationError(
          FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
          "Could not save the composition declaration.",
        );
      }),
      syncUpdate: vi.fn(async () => {
        throw new Error("Unexpected syncUpdate call.");
      }),
    };
    const phosphorus = (await context.nutrientRepository.list()).find((item) => item.symbol === "P")!;

    const failingContext = { ...context, registration };

    await expect(
      createFertilizerWithCompositionsUseCase(
      {
        ...DEFAULT_SOLID_PACKAGE,
          name: "Rollback test",
          compositions: [
            {
              nutrientId: phosphorus.id,
              declaredValue: 10,
              concentrationBase: "PERCENT_MASS_MASS",
              chemicalForm: "P",
            },
          ],
        },
        failingContext,
      ),
    ).rejects.toBeInstanceOf(ApplicationError);

    const fertilizers = await context.fertilizerRepository.list();
    expect(fertilizers).toHaveLength(0);
  });
});