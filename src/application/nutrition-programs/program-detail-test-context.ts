import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import {
  createDosagePlanningUsageChecker,
  createFertilizerReferenceChecker,
} from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryFertilizerPriceRepository,
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import type { NutritionProgramDetailContext } from "./use-case-deps";

export const programDetailTestDomain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

export async function buildProgramDetailTestContext(): Promise<{
  context: NutritionProgramDetailContext;
  fertilizer: ReturnType<typeof createTestFertilizer>;
  secondFertilizer: ReturnType<typeof createTestFertilizer>;
}> {
  const fertilizer = createTestFertilizer({ name: "MAP" }, programDetailTestDomain);
  const secondFertilizer = createTestFertilizer({ name: "Urea" }, programDetailTestDomain);
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const dosageRepository = new InMemoryDosageRepository();
  const snapshotRepository = new InMemoryDosageSnapshotRepository();
  const fertilizerRepository = new InMemoryFertilizerRepository({
    initial: [fertilizer, secondFertilizer],
    referenceChecker: createFertilizerReferenceChecker(
      compositionRepository,
      createDosagePlanningUsageChecker(dosageRepository),
      undefined,
      { isFertilizerReferenced: () => false },
      {
        hasSnapshotUsage: (fertilizerId: string) => snapshotRepository.hasFertilizerUsage(fertilizerId),
      },
    ),
  });

  for (const entry of [
    {
      fertilizerId: fertilizer.id,
      nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      nutrientSymbol: "P",
      declaredValue: 11,
      chemicalForm: "P" as const,
    },
    {
      fertilizerId: secondFertilizer.id,
      nutrientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      nutrientSymbol: "N",
      declaredValue: 46,
      chemicalForm: "N" as const,
    },
  ]) {
    await compositionRepository.insert(
      createFertilizerComposition(
        {
          ...entry,
          concentrationBase: "PERCENT_MASS_MASS",
        },
        programDetailTestDomain,
      ),
    );
  }

  const context: NutritionProgramDetailContext = {
    programRepository: new InMemoryNutritionProgramRepository(),
    weekRepository: new InMemoryWeekRepository(),
    recipeRepository: new InMemoryRecipeRepository(),
    dosageRepository,
    snapshotRepository,
    fertilizerRepository,
    compositionRepository,
    priceRepository: new InMemoryFertilizerPriceRepository(),
    snapshotDomain: resolveDosageSnapshotDependencies(programDetailTestDomain),
    domain: programDetailTestDomain,
  };

  return { context, fertilizer, secondFertilizer };
}