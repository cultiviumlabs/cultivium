import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import { addFertilizerToProgramUseCase } from "./add-fertilizer-to-program";
import { buildProgramDetailTestContext } from "./program-detail-test-context";
import { createNutritionProgramUseCase } from "./create-nutrition-program";
import { deleteNutritionProgramUseCase } from "./delete-nutrition-program";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";

describe("deleteNutritionProgramUseCase", () => {
  it("removes the program and all weeks, recipes, and dosages", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Delete me" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);

    const weeksBefore = await context.weekRepository.listByProgram(program.id);
    expect(weeksBefore.length).toBeGreaterThan(0);
    const firstRecipe = await context.recipeRepository.findByWeekId(weeksBefore[0]!.id);
    expect(firstRecipe).toBeDefined();
    const dosagesBefore = await context.dosageRepository.listByRecipe(firstRecipe!.id);
    expect(dosagesBefore.length).toBeGreaterThan(0);

    await deleteNutritionProgramUseCase(program.id, context);

    expect(await context.programRepository.findById(program.id)).toBeUndefined();
    expect(await context.weekRepository.listByProgram(program.id)).toHaveLength(0);
    expect(await context.recipeRepository.findByWeekId(weeksBefore[0]!.id)).toBeUndefined();
    expect(await context.dosageRepository.listByRecipe(firstRecipe!.id)).toHaveLength(0);
  });

  it("rejects unknown program id", async () => {
    const { context } = await buildProgramDetailTestContext();
    await expect(
      deleteNutritionProgramUseCase("00000000-0000-4000-8000-000000009999", context),
    ).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.NOT_FOUND,
    } satisfies Partial<ApplicationError>);
  });
});