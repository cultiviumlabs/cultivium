import { describe, expect, it } from "vitest";
import { createNutritionProgram, updateNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import type { NutritionProgramRepository } from "./nutrition-program-repository";
import { InMemoryNutritionProgramRepository } from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { addFertilizerToProgramUseCase } from "./add-fertilizer-to-program";
import { createNutritionProgramUseCase } from "./create-nutrition-program";
import { getNutritionProgramDetailUseCase } from "./get-nutrition-program-detail";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { buildProgramDetailTestContext, programDetailTestDomain } from "./program-detail-test-context";
import { updateProgramMetadataUseCase } from "./update-program-metadata";

describe("updateProgramMetadataUseCase", () => {
  it("updates name and description while preserving program id and weeks", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const created = await createNutritionProgramUseCase(
      { name: "Original", description: "Notes" },
      context,
    );
    await addFertilizerToProgramUseCase(created.id, fertilizer.id, context);

    const beforeDetail = await getNutritionProgramDetailUseCase(created.id, context);
    const weekIds = beforeDetail.weeks.map((entry) => entry.week.id);
    const fertilizerRowCount = beforeDetail.weeks[0]!.dosages.length;

    const updated = await updateProgramMetadataUseCase(
      created.id,
      { name: "Renamed plan", description: null },
      context,
    );

    expect(updated.id).toBe(created.id);
    expect(updated.name).toBe("Renamed plan");
    expect(updated.description).toBeUndefined();
    expect(updated.referenceVolume).toBe(created.referenceVolume);
    expect(updated.createdAt).toBe(created.createdAt);

    const afterDetail = await getNutritionProgramDetailUseCase(created.id, context);
    expect(afterDetail.weeks.map((entry) => entry.week.id)).toEqual(weekIds);
    expect(afterDetail.weeks[0]!.dosages).toHaveLength(fertilizerRowCount);
  });

  it("updates both fields together", async () => {
    const { context } = await buildProgramDetailTestContext();
    const created = await createNutritionProgramUseCase({ name: "Plan" }, context);

    const updated = await updateProgramMetadataUseCase(
      created.id,
      { name: "Spring batch", description: "Greenhouse" },
      context,
    );

    expect(updated.name).toBe("Spring batch");
    expect(updated.description).toBe("Greenhouse");
  });

  it("rejects invalid name with the same domain rule as creation", async () => {
    const { context } = await buildProgramDetailTestContext();
    const created = await createNutritionProgramUseCase({ name: "Plan" }, context);

    await expect(
      updateProgramMetadataUseCase(created.id, { name: "   ", description: null }, context),
    ).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.METADATA_INVALID,
      message: "Nutrition program name is required.",
    });
  });

  it("throws when the program does not exist", async () => {
    const { context } = await buildProgramDetailTestContext();

    await expect(
      updateProgramMetadataUseCase(
        "00000000-0000-4000-8000-000000000099",
        { name: "X", description: null },
        context,
      ),
    ).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.NOT_FOUND,
    });
  });

  it("propagates repository persistence failures", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const program = createNutritionProgram({ name: "Plan" }, programDetailTestDomain);
    await programRepository.insert(program);

    const failingRepository: NutritionProgramRepository = {
      findById: (id) => programRepository.findById(id),
      list: () => programRepository.list(),
      insert: (entry) => programRepository.insert(entry),
      remove: (id) => programRepository.remove(id),
      replace: async () => {
        throw new Error("disk full");
      },
    };

    const { context } = await buildProgramDetailTestContext();
    await expect(
      updateProgramMetadataUseCase(
        program.id,
        { name: "New name", description: null },
        { ...context, programRepository: failingRepository },
      ),
    ).rejects.toThrow("disk full");

    expect((await programRepository.findById(program.id))?.name).toBe("Plan");
  });
});

describe("updateNutritionProgram metadata", () => {
  it("collapses name whitespace and clears description", () => {
    const program = createNutritionProgram({ name: "Plan", description: "A" }, programDetailTestDomain);
    const updated = updateNutritionProgram(
      program,
      { name: "  Spring   batch  ", description: null },
      { ...programDetailTestDomain, now: () => new Date("2026-12-08T12:00:00.000Z") },
    );
    expect(updated.name).toBe("Spring batch");
    expect(updated.description).toBeUndefined();
    expect(updated.id).toBe(program.id);
    expect(updated.updatedAt).toBe("2026-12-08T12:00:00.000Z");
  });
});