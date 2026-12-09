import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import { reviseDosageApplicationUseCase } from "../dosages/revise-dosage-application";
import { deleteFertilizerUseCase } from "../fertilizers/delete-fertilizer";
import { FertilizerApplicationErrorCode } from "../fertilizers/fertilizer-errors";
import { addFertilizerToProgramUseCase } from "./add-fertilizer-to-program";
import { createNutritionProgramUseCase } from "./create-nutrition-program";
import { getNutritionProgramDetailUseCase } from "./get-nutrition-program-detail";
import { buildProgramDetailTestContext } from "./program-detail-test-context";
import { removeFertilizerFromProgramUseCase } from "./remove-fertilizer-from-program";

describe("removeFertilizerFromProgramUseCase", () => {
  it("removes dosages but keeps historical snapshots and blocks fertilizer delete", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Plan" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);

    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    const dosageEntry = detail.weeks[0]?.dosages[0];
    if (dosageEntry === undefined) {
      throw new Error("Expected dosage.");
    }

    const firstSnapshotId = dosageEntry.snapshot.id;
    const revised = await reviseDosageApplicationUseCase(
      dosageEntry.dosage.id,
      { quantity: 3 },
      {
        dosageRepository: context.dosageRepository,
        snapshotRepository: context.snapshotRepository,
        recipeRepository: context.recipeRepository,
        weekRepository: context.weekRepository,
        programRepository: context.programRepository,
        fertilizerRepository: context.fertilizerRepository,
        compositionRepository: context.compositionRepository,
        priceRepository: context.priceRepository,
        snapshotDomain: context.snapshotDomain,
      },
    );

    expect(revised.dosage.activeSnapshotId).not.toBe(firstSnapshotId);
    expect(await context.snapshotRepository.findById(firstSnapshotId)).toBeDefined();

    await removeFertilizerFromProgramUseCase(program.id, fertilizer.id, context);

    expect(await context.snapshotRepository.findById(firstSnapshotId)).toBeDefined();
    expect(await context.snapshotRepository.findById(revised.snapshot.id)).toBeDefined();

    const detailAfter = await getNutritionProgramDetailUseCase(program.id, context);
    expect(
      detailAfter.weeks.every((week) =>
        week.dosages.every((entry) => entry.dosage.fertilizerId !== fertilizer.id),
      ),
    ).toBe(true);

    await expect(
      deleteFertilizerUseCase(fertilizer.id, {
        repository: context.fertilizerRepository,
        compositionRepository: context.compositionRepository,
        priceRepository: context.priceRepository,
        domain: context.domain,
      }),
    ).rejects.toMatchObject({
      code: FertilizerApplicationErrorCode.IN_USE,
    } satisfies Partial<ApplicationError>);
  });
});