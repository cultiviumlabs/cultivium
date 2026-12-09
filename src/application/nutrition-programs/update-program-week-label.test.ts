import { describe, expect, it } from "vitest";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createWeek } from "../../domain/nutrition-programs/week";
import {
  InMemoryNutritionProgramRepository,
  InMemoryWeekRepository,
} from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { ApplicationError } from "../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { updateProgramWeekLabelUseCase } from "./update-program-week-label";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("updateProgramWeekLabelUseCase", () => {
  it("updates week label", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const weekRepository = new InMemoryWeekRepository();
    const program = createNutritionProgram({ name: "Plan" }, domain);
    await programRepository.insert(program);
    const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
    await weekRepository.insert(week);

    const updated = await updateProgramWeekLabelUseCase(program.id, week.id, "Transplant", {
      programRepository,
      weekRepository,
      recipeRepository: {} as never,
      dosageRepository: {} as never,
      snapshotRepository: {} as never,
      fertilizerRepository: {} as never,
      compositionRepository: {} as never,
      priceRepository: {} as never,
      domain,
      snapshotDomain: domain,
    });

    expect(updated.label).toBe("Transplant");
    expect((await weekRepository.findById(week.id))?.label).toBe("Transplant");
  });

  it("rejects empty label", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const weekRepository = new InMemoryWeekRepository();
    const program = createNutritionProgram({ name: "Plan" }, domain);
    await programRepository.insert(program);
    const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
    await weekRepository.insert(week);

    await expect(
      updateProgramWeekLabelUseCase(program.id, week.id, "   ", {
        programRepository,
        weekRepository,
        recipeRepository: {} as never,
        dosageRepository: {} as never,
        snapshotRepository: {} as never,
        fertilizerRepository: {} as never,
        compositionRepository: {} as never,
        priceRepository: {} as never,
        domain,
        snapshotDomain: domain,
      }),
    ).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.WEEK_LABEL_INVALID,
    } satisfies Partial<ApplicationError>);
  });

  it("rejects week outside program", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const weekRepository = new InMemoryWeekRepository();
    const program = createNutritionProgram({ name: "Plan" }, domain);
    const other = createNutritionProgram({ name: "Other" }, domain);
    await programRepository.insert(program);
    await programRepository.insert(other);
    const week = createWeek({ programId: other.id, sortOrder: 1, label: "Week 1" }, domain);
    await weekRepository.insert(week);

    await expect(
      updateProgramWeekLabelUseCase(program.id, week.id, "New label", {
        programRepository,
        weekRepository,
        recipeRepository: {} as never,
        dosageRepository: {} as never,
        snapshotRepository: {} as never,
        fertilizerRepository: {} as never,
        compositionRepository: {} as never,
        priceRepository: {} as never,
        domain,
        snapshotDomain: domain,
      }),
    ).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.WEEK_NOT_FOUND,
    } satisfies Partial<ApplicationError>);
  });
});