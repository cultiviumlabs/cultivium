import { describe, expect, it } from "vitest";
import { createNutritionProgram } from "../../../domain/nutrition-programs/nutrition-program";
import { createTestFertilizer } from "../../../domain/fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import { resolveDosageSnapshotDependencies } from "../../../domain/dosage-snapshots/dosage-snapshot";
import {
  InMemoryDosageRepository,
  InMemoryDosageSnapshotRepository,
  InMemoryFertilizerPriceRepository,
  InMemoryNutritionProgramRepository,
  InMemoryRecipeRepository,
  InMemoryWeekRepository,
} from "../../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { InMemoryFertilizerRepository } from "../../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryFertilizerCompositionRepository } from "../../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { addProgramWeekUseCase } from "../add-program-week";
import { addDosageUseCase } from "../../dosages/add-dosage";
import { getNutritionProgramDetailUseCase } from "../get-nutrition-program-detail";
import { createNutritionFormulationAppApi } from "../../../composition/create-nutrition-formulation-api";
import type { NutritionProgramDetailContext } from "../use-case-deps";
import { buildWeekFormulationProblem } from "./build-formulation-problem";
import { detectFormulationPath } from "../../../domain/nutrition-formulation";

const NUTRIENT_N = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const NUTRIENT_P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

async function buildReferenceProgram(
  context: NutritionProgramDetailContext,
  options: { includeSecondDose?: boolean } = { includeSecondDose: true },
) {
  const fertA = createTestFertilizer({ name: "Fert A" }, domain);
  const fertB = createTestFertilizer({ name: "Fert B" }, domain);
  const fertC = createTestFertilizer({ name: "Fert C" }, domain);
  await context.fertilizerRepository.insert(fertA);
  await context.fertilizerRepository.insert(fertB);
  await context.fertilizerRepository.insert(fertC);
  for (const [fert, nutrientId, symbol, value] of [
    [fertA, NUTRIENT_N, "N", 10],
    [fertB, NUTRIENT_P, "P", 10],
    [fertC, NUTRIENT_N, "N", 5],
  ] as const) {
    await context.compositionRepository.insert(
      createFertilizerComposition(
        {
          fertilizerId: fert.id,
          nutrientId,
          nutrientSymbol: symbol,
          declaredValue: value,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: symbol,
        },
        domain,
      ),
    );
  }

  const program = createNutritionProgram(
    { name: "Reference", referenceVolume: 3, referenceVolumeUnit: "L" },
    domain,
  );
  await context.programRepository.insert(program);
  const week = await addProgramWeekUseCase(
    { programId: program.id, label: "Week 1", sortOrder: 1 },
    context,
  );
  const dosageContext = {
    dosageRepository: context.dosageRepository,
    snapshotRepository: context.snapshotRepository,
    recipeRepository: context.recipeRepository,
    weekRepository: context.weekRepository,
    programRepository: context.programRepository,
    fertilizerRepository: context.fertilizerRepository,
    compositionRepository: context.compositionRepository,
    priceRepository: context.priceRepository,
    snapshotDomain: context.snapshotDomain,
  };
  await addDosageUseCase(
    {
      recipeId: week.recipe.id,
      fertilizerId: fertA.id,
      quantity: 0.1,
      quantityUnit: "G",
      sortOrder: 1,
    },
    dosageContext,
  );
  if (options.includeSecondDose) {
    await addDosageUseCase(
      {
        recipeId: week.recipe.id,
        fertilizerId: fertB.id,
        quantity: 0.05,
        quantityUnit: "G",
        sortOrder: 2,
      },
      dosageContext,
    );
  }
  return { program, fertA, fertB, fertC };
}

function buildContext(): NutritionProgramDetailContext {
  const fertilizerRepository = new InMemoryFertilizerRepository();
  return {
    programRepository: new InMemoryNutritionProgramRepository(),
    weekRepository: new InMemoryWeekRepository(),
    recipeRepository: new InMemoryRecipeRepository(),
    dosageRepository: new InMemoryDosageRepository(),
    snapshotRepository: new InMemoryDosageSnapshotRepository(),
    fertilizerRepository,
    compositionRepository: new InMemoryFertilizerCompositionRepository(),
    priceRepository: new InMemoryFertilizerPriceRepository(),
    snapshotDomain: resolveDosageSnapshotDependencies(domain),
    domain,
  };
}

describe("wizard formulation use cases", () => {
  it("scales targets and selects identity vs nnls path per week", async () => {
    const context = buildContext();
    const { program, fertA, fertB, fertC } = await buildReferenceProgram(context);
    const detail = await getNutritionProgramDetailUseCase(program.id, context);
    const week = detail.weeks[0]!;

    const fertilizersById = new Map([
      [fertA.id, fertA],
      [fertB.id, fertB],
    ]);
    const compositionsByFertilizerId = new Map([
      [fertA.id, await context.compositionRepository.findByFertilizerId(fertA.id)],
      [fertB.id, await context.compositionRepository.findByFertilizerId(fertB.id)],
    ]);
    const identityProblem = buildWeekFormulationProblem({
      weekDetail: week,
      referenceVolumeLiters: 3,
      wizardVolumeLiters: 9,
      candidateFertilizerIds: [fertA.id, fertB.id],
      fertilizersById,
      compositionsByFertilizerId,
      algorithmId: "nnls",
      algorithmParameters: {},
    });
    const scaledN = identityProblem.scaledTargetMgByNutrientId.get(NUTRIENT_N)!;
    expect(scaledN).toBeCloseTo((week.recipe.nutrientDeliveries.find((d) => d.nutrientId === NUTRIENT_N)?.amountMg ?? 0) * 3, 5);
    const positive = new Set([fertA.id, fertB.id]);
    expect(detectFormulationPath([fertA.id, fertB.id], positive)).toBe("identity");
    expect(detectFormulationPath([fertA.id, fertB.id, fertC.id], positive)).toBe("nnls");
  });

  it("runs identity path 3 L to 9 L end-to-end and creates mirrored weeks", async () => {
    const context = buildContext();
    const { program, fertA } = await buildReferenceProgram(context, { includeSecondDose: false });
    const api = createNutritionFormulationAppApi(context);
    const run = await api.runFormulation({
      referenceProgramId: program.id,
      wizardVolumeLiters: 9,
      candidateFertilizerIds: [fertA.id],
      algorithmId: "nnls",
      algorithmParameters: {},
    });
    const weekResult = run.weeks[0]?.result;
    expect(weekResult?.kind).toBe("success");
    if (weekResult?.kind !== "success") {
      return;
    }
    expect(weekResult.path).toBe("identity");
    expect(weekResult.doses[0]?.quantity).toBeCloseTo(0.3, 5);

    const created = await api.createProgramFromWizard({
      name: "Wizard plan",
      formulationRun: run,
      algorithmParameters: {},
    });
    expect(created.referenceVolume).toBe(9);
    const createdDetail = await getNutritionProgramDetailUseCase(created.id, context);
    expect(createdDetail.weeks).toHaveLength(1);
    expect(createdDetail.weeks[0]?.week.label).toBe("Week 1");
  });

  it("copies reference fertilizer display order into wizard-created program", async () => {
    const context = buildContext();
    const { program, fertA, fertB } = await buildReferenceProgram(context);
    await context.programRepository.replace({
      ...program,
      fertilizerDisplayOrderIds: [fertB.id, fertA.id],
    });
    const api = createNutritionFormulationAppApi(context);
    const run = await api.runFormulation({
      referenceProgramId: program.id,
      wizardVolumeLiters: 3,
      candidateFertilizerIds: [fertA.id, fertB.id],
      algorithmId: "nnls",
      algorithmParameters: {},
    });
    const created = await api.createProgramFromWizard({
      name: "Wizard fertilizer order",
      formulationRun: run,
      algorithmParameters: {},
    });
    expect(created.fertilizerDisplayOrderIds).toEqual([fertB.id, fertA.id]);
  });

  it("uses nnls when an extra candidate is selected", async () => {
    const context = buildContext();
    const { program, fertA, fertB, fertC } = await buildReferenceProgram(context);
    const api = createNutritionFormulationAppApi(context);
    const run = await api.runFormulation({
      referenceProgramId: program.id,
      wizardVolumeLiters: 3,
      candidateFertilizerIds: [fertA.id, fertB.id, fertC.id],
      algorithmId: "nnls",
      algorithmParameters: {},
    });
    expect(run.weeks[0]?.result.kind).toBe("success");
    if (run.weeks[0]?.result.kind !== "success") {
      return;
    }
    expect(run.weeks[0].result.path).toBe("nnls");
  });
});