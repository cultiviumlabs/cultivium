import { describe, expect, it } from "vitest";
import { DEFAULT_PROGRAM_WEEK_COUNT } from "../../domain/nutrition-programs/program-defaults";
import {
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { createNutritionProgramUseCase } from "./create-nutrition-program";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("createNutritionProgramUseCase", () => {
  it("creates twelve default weeks", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const weekRepository = new InMemoryWeekRepository();
    const recipeRepository = new InMemoryRecipeRepository();

    const program = await createNutritionProgramUseCase(
      { name: "Lettuce plan" },
      {
        programRepository,
        weekRepository,
        recipeRepository,
        domain,
      },
    );

    const weeks = await weekRepository.listByProgram(program.id);
    expect(weeks).toHaveLength(DEFAULT_PROGRAM_WEEK_COUNT);
    expect(program.referenceVolume).toBe(100);
  });
});