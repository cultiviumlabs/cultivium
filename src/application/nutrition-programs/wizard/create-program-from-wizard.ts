import { createNutritionProgram } from "../../../domain/nutrition-programs/nutrition-program";
import {
  DEFAULT_ZERO_DOSE_THRESHOLD,
  NNLS_ZERO_DOSE_THRESHOLD_PARAM,
} from "../../../domain/nutrition-formulation";
import { addProgramWeekUseCase } from "../add-program-week";
import { addFertilizerToProgramUseCase } from "../add-fertilizer-to-program";
import { getNutritionProgramDetailUseCase } from "../get-nutrition-program-detail";
import { ApplicationError } from "../../shared/application-error";
import { NutritionProgramApplicationErrorCode } from "../nutrition-program-errors";
import { reviseDosageApplicationUseCase } from "../../dosages/revise-dosage-application";
import type { NutritionProgramDetailContext } from "../use-case-deps";
import type { WizardFormulationRunResult } from "./run-wizard-formulation";

export async function createNutritionProgramFromWizardUseCase(
  input: {
    name: string;
    description?: string | null;
    formulationRun: WizardFormulationRunResult;
    zeroDoseThreshold?: number;
  },
  context: NutritionProgramDetailContext,
) {
  const threshold = input.zeroDoseThreshold ?? DEFAULT_ZERO_DOSE_THRESHOLD;
  const blockedWeek = input.formulationRun.weeks.find((week) => week.result.kind === "blocked");
  if (blockedWeek !== undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.FORMULATION_WEEK_BLOCKED,
      `Week "${blockedWeek.weekLabel}" cannot be formulated with the current candidates.`,
    );
  }

  const referenceDetail = await getNutritionProgramDetailUseCase(
    input.formulationRun.referenceProgramId,
    context,
  );

  const fertilizerIds = new Set<string>();
  for (const week of input.formulationRun.weeks) {
    if (week.result.kind !== "success") {
      continue;
    }
    for (const dose of week.result.doses) {
      if (dose.quantity > threshold) {
        fertilizerIds.add(dose.fertilizerId);
      }
    }
  }

  const program = createNutritionProgram(
    {
      name: input.name,
      description: input.description ?? undefined,
      referenceVolume: input.formulationRun.wizardVolumeLiters,
      referenceVolumeUnit: "L",
      fertilizerDisplayOrderIds: referenceDetail.program.fertilizerDisplayOrderIds,
    },
    context.domain,
  );
  await context.programRepository.insert(program);

  const newWeeksBySortOrder = new Map<number, { weekId: string }>();
  for (const referenceWeek of referenceDetail.weeks) {
    const created = await addProgramWeekUseCase(
      {
        programId: program.id,
        label: referenceWeek.week.label,
        sortOrder: referenceWeek.week.sortOrder,
      },
      context,
    );
    newWeeksBySortOrder.set(referenceWeek.week.sortOrder, { weekId: created.week.id });
  }

  for (const fertilizerId of fertilizerIds) {
    await addFertilizerToProgramUseCase(program.id, fertilizerId, context);
  }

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

  const newProgramDetail = await getNutritionProgramDetailUseCase(program.id, context);
  for (const weekOutcome of input.formulationRun.weeks) {
    if (weekOutcome.result.kind !== "success") {
      continue;
    }
    const newWeek = newProgramDetail.weeks.find(
      (entry) => entry.week.sortOrder === weekOutcome.sortOrder,
    );
    if (newWeek === undefined) {
      continue;
    }
    for (const dose of weekOutcome.result.doses) {
      if (dose.quantity <= threshold) {
        continue;
      }
      const existing = newWeek.dosages.find((entry) => entry.dosage.fertilizerId === dose.fertilizerId);
      if (existing === undefined) {
        continue;
      }
      await reviseDosageApplicationUseCase(
        existing.dosage.id,
        { quantity: dose.quantity, quantityUnit: dose.quantityUnit },
        dosageContext,
      );
    }
  }

  const created = await context.programRepository.findById(program.id);
  if (created === undefined) {
    throw new ApplicationError(
      NutritionProgramApplicationErrorCode.NOT_FOUND,
      "Created nutrition program could not be loaded.",
    );
  }
  return created;
}

export function resolveWizardZeroDoseThreshold(
  algorithmParameters: Readonly<Record<string, number>>,
): number {
  const raw = algorithmParameters[NNLS_ZERO_DOSE_THRESHOLD_PARAM];
  if (raw !== undefined && Number.isFinite(raw)) {
    return raw;
  }
  return DEFAULT_ZERO_DOSE_THRESHOLD;
}