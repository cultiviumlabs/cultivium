import { listFormulationAlgorithms } from "../domain/nutrition-formulation";
import {
  createNutritionProgramFromWizardUseCase,
  resolveWizardZeroDoseThreshold,
} from "../application/nutrition-programs/wizard/create-program-from-wizard";
import { runWizardFormulationUseCase } from "../application/nutrition-programs/wizard/run-wizard-formulation";
import type { NutritionProgramDetailContext } from "../application/nutrition-programs/use-case-deps";
import type { WizardFormulationRunResult } from "../application/nutrition-programs/wizard/run-wizard-formulation";

export type NutritionFormulationAppApi = {
  listAlgorithms(): ReturnType<typeof listFormulationAlgorithms>;
  runFormulation(input: {
    referenceProgramId: string;
    wizardVolumeLiters: number;
    candidateFertilizerIds: readonly string[];
    algorithmId: string;
    algorithmParameters: Readonly<Record<string, number>>;
  }): ReturnType<typeof runWizardFormulationUseCase>;
  createProgramFromWizard(input: {
    name: string;
    description?: string | null;
    formulationRun: WizardFormulationRunResult;
    algorithmParameters: Readonly<Record<string, number>>;
  }): ReturnType<typeof createNutritionProgramFromWizardUseCase>;
};

export function createNutritionFormulationAppApi(
  context: NutritionProgramDetailContext,
): NutritionFormulationAppApi {
  return {
    listAlgorithms: () => listFormulationAlgorithms(),
    runFormulation: (input) => runWizardFormulationUseCase(input, context),
    createProgramFromWizard: (input) =>
      createNutritionProgramFromWizardUseCase(
        {
          name: input.name,
          description: input.description,
          formulationRun: input.formulationRun,
          zeroDoseThreshold: resolveWizardZeroDoseThreshold(input.algorithmParameters),
        },
        context,
      ),
  };
}