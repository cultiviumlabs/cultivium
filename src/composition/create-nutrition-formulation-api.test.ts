import { describe, expect, it } from "vitest";
import { resolveDosageSnapshotDependencies } from "../domain/dosage-snapshots/dosage-snapshot";
import { NNLS_ALGORITHM_ID } from "../domain/nutrition-formulation";
import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryFertilizerPriceRepository,
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { InMemoryFertilizerRepository } from "../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryFertilizerCompositionRepository } from "../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { createNutritionFormulationAppApi } from "./create-nutrition-formulation-api";

describe("createNutritionFormulationAppApi", () => {
  it("lists NNLS and exposes run/create handlers", () => {
    const domain = {
      createId: (): string => crypto.randomUUID(),
      now: () => new Date("2026-12-07T18:00:00.000Z"),
    };
    const api = createNutritionFormulationAppApi({
      programRepository: new InMemoryNutritionProgramRepository(),
      weekRepository: new InMemoryWeekRepository(),
      recipeRepository: new InMemoryRecipeRepository(),
      dosageRepository: new InMemoryDosageRepository(),
      snapshotRepository: new InMemoryDosageSnapshotRepository(),
      fertilizerRepository: new InMemoryFertilizerRepository(),
      compositionRepository: new InMemoryFertilizerCompositionRepository(),
      priceRepository: new InMemoryFertilizerPriceRepository(),
      snapshotDomain: resolveDosageSnapshotDependencies(domain),
      domain,
    });
    const algorithms = api.listAlgorithms();
    expect(algorithms.some((entry) => entry.id === NNLS_ALGORITHM_ID)).toBe(true);
    expect(typeof api.runFormulation).toBe("function");
    expect(typeof api.createProgramFromWizard).toBe("function");
  });
});