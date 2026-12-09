import type { FertilizerComposition } from "../domain/fertilizer-compositions/fertilizer-composition";
import {
  addFertilizerCompositionUseCase,
  listFertilizerCompositionsUseCase,
  removeFertilizerCompositionUseCase,
  updateFertilizerCompositionUseCase,
  type AddFertilizerCompositionInput,
  type UpdateFertilizerCompositionUseCaseInput,
} from "../application/fertilizer-compositions";
import type { FertilizerCompositionUseCaseContext } from "../application/fertilizer-compositions/use-case-deps";

export type FertilizerCompositionAppApi = {
  listByFertilizer(fertilizerId: string): Promise<readonly FertilizerComposition[]>;
  add(input: AddFertilizerCompositionInput): Promise<FertilizerComposition>;
  update(
    id: string,
    input: UpdateFertilizerCompositionUseCaseInput,
  ): Promise<FertilizerComposition>;
  remove(id: string): Promise<void>;
};

export function createFertilizerCompositionAppApi(
  context: FertilizerCompositionUseCaseContext,
): FertilizerCompositionAppApi {
  return {
    listByFertilizer: (fertilizerId) =>
      listFertilizerCompositionsUseCase(fertilizerId, context),
    add: (input) => addFertilizerCompositionUseCase(input, context),
    update: (id, input) => updateFertilizerCompositionUseCase(id, input, context),
    remove: (id) => removeFertilizerCompositionUseCase(id, context),
  };
}