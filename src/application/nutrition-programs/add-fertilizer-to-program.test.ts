import { describe, expect, it } from "vitest";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { ApplicationError } from "../shared/application-error";
import { archiveFertilizerUseCase } from "../fertilizers/archive-fertilizer";
import { addFertilizerToProgramUseCase } from "./add-fertilizer-to-program";
import { NutritionProgramApplicationErrorCode } from "./nutrition-program-errors";
import { createNutritionProgramUseCase } from "./create-nutrition-program";
import { getNutritionProgramDetailUseCase } from "./get-nutrition-program-detail";
import { buildProgramDetailTestContext } from "./program-detail-test-context";

describe("addFertilizerToProgramUseCase", () => {
  it("assigns increasing sortOrder per recipe when adding fertilizers", async () => {
    const { context, fertilizer, secondFertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Plan" }, context);
    await addFertilizerToProgramUseCase(program.id, fertilizer.id, context);
    await addFertilizerToProgramUseCase(program.id, secondFertilizer.id, context);

    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    for (const week of detail.weeks) {
      const orders = [...week.dosages].map((entry) => entry.dosage.sortOrder).sort((a, b) => a - b);
      expect(orders).toEqual([1, 2]);
    }
  });

  it("rejects archived fertilizers", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    const program = await createNutritionProgramUseCase({ name: "Plan" }, context);
    await archiveFertilizerUseCase(fertilizer.id, {
      repository: context.fertilizerRepository,
      domain: context.domain,
    });

    await expect(addFertilizerToProgramUseCase(program.id, fertilizer.id, context)).rejects.toMatchObject({
      code: NutritionProgramApplicationErrorCode.FERTILIZER_ARCHIVED,
    } satisfies Partial<ApplicationError>);
  });

  it("adds a fertilizer that already has a vigente price with zero-quantity dosages", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    await context.priceRepository.insert(
      createFertilizerPrice(
        {
          fertilizerId: fertilizer.id,
          monetaryAmount: 50,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "KG",
          effectiveDate: "2026-12-07",
        },
        context.domain,
      ),
    );
    const program = await createNutritionProgramUseCase({ name: "Plan" }, context);

    await expect(
      addFertilizerToProgramUseCase(program.id, fertilizer.id, context),
    ).resolves.toMatchObject({ fertilizerId: fertilizer.id });

    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    expect(detail.weeks.length).toBeGreaterThan(0);
    for (const week of detail.weeks) {
      expect(week.dosages).toHaveLength(1);
      expect(week.dosages[0]?.dosage.quantity).toBe(0);
      expect(week.dosages[0]?.snapshot.priceCapture.status).toBe("PRESENT");
      expect(week.dosages[0]?.snapshot.applicationCapture.unitPriceAmount).toBeCloseTo(0.05);
    }
  });

  it("adds a liquid fertilizer priced by kilogram using package physics", async () => {
    const { context } = await buildProgramDetailTestContext();
    const liquid = createTestFertilizer(
      {
        name: "Fulvic acid",
        physicalState: "LIQUID",
      },
      context.domain,
    );
    await context.fertilizerRepository.insert(liquid);
    await context.compositionRepository.insert(
      createFertilizerComposition(
        {
          fertilizerId: liquid.id,
          nutrientId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          nutrientSymbol: "C",
          declaredValue: 2,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "ELEMENTAL",
        },
        context.domain,
      ),
    );
    await context.priceRepository.insert(
      createFertilizerPrice(
        {
          fertilizerId: liquid.id,
          monetaryAmount: 22.4,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "KG",
          effectiveDate: "2026-12-07",
        },
        context.domain,
      ),
    );
    const program = await createNutritionProgramUseCase({ name: "Liquid plan" }, context);

    await addFertilizerToProgramUseCase(program.id, liquid.id, context);

    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    const firstDosage = detail.weeks[0]?.dosages[0];
    expect(firstDosage?.dosage.quantityUnit).toBe("ML");
    expect(firstDosage?.snapshot.applicationCapture.unitPriceAmount).toBeCloseTo(22.4 / (1000 / 1.12));
  });

  it("adds solid fertilizer when vigente price is declared per liter (volume package unit)", async () => {
    const { context, fertilizer } = await buildProgramDetailTestContext();
    await context.priceRepository.insert(
      createFertilizerPrice(
        {
          fertilizerId: fertilizer.id,
          monetaryAmount: 50,
          currencyCode: "BRL",
          packageContent: 1,
          packageContentUnit: "L",
          effectiveDate: "2026-12-07",
        },
        context.domain,
      ),
    );
    const program = await createNutritionProgramUseCase({ name: "Solid + L price" }, context);

    await expect(
      addFertilizerToProgramUseCase(program.id, fertilizer.id, context),
    ).resolves.toMatchObject({ fertilizerId: fertilizer.id });
  });
});