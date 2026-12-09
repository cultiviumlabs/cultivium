import { describe, expect, it } from "vitest";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { InMemoryNutritionProgramRepository } from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import type { NutritionProgramDetailContext } from "./use-case-deps";
import { updateFertilizerDisplayOrderUseCase } from "./update-fertilizer-display-order";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-09T12:00:00.000Z"),
};

const FERT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FERT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("updateFertilizerDisplayOrderUseCase", () => {
  it("persists fertilizer display order on the program", async () => {
    const programRepository = new InMemoryNutritionProgramRepository();
    const program = createNutritionProgram({ name: "Plan" }, domain);
    await programRepository.insert(program);
    const context = { programRepository, domain } as unknown as NutritionProgramDetailContext;

    const updated = await updateFertilizerDisplayOrderUseCase(program.id, [FERT_B, FERT_A], context);
    expect(updated.fertilizerDisplayOrderIds).toEqual([FERT_B, FERT_A]);
    expect((await programRepository.findById(program.id))?.fertilizerDisplayOrderIds).toEqual([
      FERT_B,
      FERT_A,
    ]);
  });
});