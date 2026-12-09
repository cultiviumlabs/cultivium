import {
  addProgramWeekUseCase,
  type AddProgramWeekInput,
} from "../application/nutrition-programs/add-program-week";
import { addFertilizerToProgramUseCase } from "../application/nutrition-programs/add-fertilizer-to-program";
import { createNutritionProgramUseCase } from "../application/nutrition-programs/create-nutrition-program";
import { deleteNutritionProgramUseCase } from "../application/nutrition-programs/delete-nutrition-program";
import { getNutritionProgramDetailUseCase } from "../application/nutrition-programs/get-nutrition-program-detail";
import { listNutritionProgramsUseCase } from "../application/nutrition-programs/list-nutrition-programs";
import { removeFertilizerFromProgramUseCase } from "../application/nutrition-programs/remove-fertilizer-from-program";
import { removeProgramWeekUseCase } from "../application/nutrition-programs/remove-program-week";
import { updateFertilizerDisplayOrderUseCase } from "../application/nutrition-programs/update-fertilizer-display-order";
import { updateProgramMetadataUseCase } from "../application/nutrition-programs/update-program-metadata";
import { updateProgramReferenceVolumeUseCase } from "../application/nutrition-programs/update-program-reference-volume";
import { updateProgramWeekLabelUseCase } from "../application/nutrition-programs/update-program-week-label";
import type { CreateNutritionProgramInput } from "../domain/nutrition-programs/nutrition-program";
import type { NutritionProgramDetailContext } from "../application/nutrition-programs/use-case-deps";

export type NutritionProgramAppApi = {
  list(): ReturnType<typeof listNutritionProgramsUseCase>;
  create(input: CreateNutritionProgramInput): ReturnType<typeof createNutritionProgramUseCase>;
  getDetail(programId: string): ReturnType<typeof getNutritionProgramDetailUseCase>;
  addWeek(input: AddProgramWeekInput): ReturnType<typeof addProgramWeekUseCase>;
  addFertilizer(programId: string, fertilizerId: string): ReturnType<typeof addFertilizerToProgramUseCase>;
  removeFertilizer(programId: string, fertilizerId: string): ReturnType<typeof removeFertilizerFromProgramUseCase>;
  removeWeek(programId: string, weekId: string): ReturnType<typeof removeProgramWeekUseCase>;
  updateWeekLabel(
    programId: string,
    weekId: string,
    label: string,
  ): ReturnType<typeof updateProgramWeekLabelUseCase>;
  updateReferenceVolume(
    programId: string,
    referenceVolume: number,
  ): ReturnType<typeof updateProgramReferenceVolumeUseCase>;
  updateMetadata(
    programId: string,
    input: { name: string; description: string | null },
  ): ReturnType<typeof updateProgramMetadataUseCase>;
  updateFertilizerDisplayOrder(
    programId: string,
    fertilizerDisplayOrderIds: readonly string[],
  ): ReturnType<typeof updateFertilizerDisplayOrderUseCase>;
  delete(programId: string): ReturnType<typeof deleteNutritionProgramUseCase>;
};

export function createNutritionProgramAppApi(
  context: NutritionProgramDetailContext,
): NutritionProgramAppApi {
  return {
    list: () => listNutritionProgramsUseCase(context),
    create: (input) => createNutritionProgramUseCase(input, context),
    getDetail: (programId) => getNutritionProgramDetailUseCase(programId, context),
    addWeek: (input) => addProgramWeekUseCase(input, context),
    addFertilizer: (programId, fertilizerId) =>
      addFertilizerToProgramUseCase(programId, fertilizerId, context),
    removeFertilizer: (programId, fertilizerId) =>
      removeFertilizerFromProgramUseCase(programId, fertilizerId, context),
    removeWeek: (programId, weekId) => removeProgramWeekUseCase(programId, weekId, context),
    updateWeekLabel: (programId, weekId, label) =>
      updateProgramWeekLabelUseCase(programId, weekId, label, context),
    updateReferenceVolume: (programId, referenceVolume) =>
      updateProgramReferenceVolumeUseCase(programId, referenceVolume, context),
    updateMetadata: (programId, input) =>
      updateProgramMetadataUseCase(programId, input, context),
    updateFertilizerDisplayOrder: (programId, fertilizerDisplayOrderIds) =>
      updateFertilizerDisplayOrderUseCase(programId, fertilizerDisplayOrderIds, context),
    delete: (programId) => deleteNutritionProgramUseCase(programId, context),
  };
}