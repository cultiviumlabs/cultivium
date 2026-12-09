import { addDosageUseCase, type AddDosageInput } from "../application/dosages/add-dosage";
import type { DosageUseCaseContext } from "../application/dosages/use-case-deps";
import { reviseDosageApplicationUseCase } from "../application/dosages/revise-dosage-application";
import type { UpdateDosageApplicationInput } from "../domain/nutrition-programs/dosage";

export type DosageAppApi = {
  add(input: AddDosageInput): ReturnType<typeof addDosageUseCase>;
  reviseApplication(
    dosageId: string,
    patch: UpdateDosageApplicationInput,
  ): ReturnType<typeof reviseDosageApplicationUseCase>;
};

export function createDosageAppApi(context: DosageUseCaseContext): DosageAppApi {
  return {
    add: (input) => addDosageUseCase(input, context),
    reviseApplication: (dosageId, patch) =>
      reviseDosageApplicationUseCase(dosageId, patch, context),
  };
}