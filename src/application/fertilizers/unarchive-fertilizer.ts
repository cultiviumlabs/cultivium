import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { FertilizerUseCaseContext } from "./use-case-deps";
import { updateFertilizerUseCase } from "./update-fertilizer";

export async function unarchiveFertilizerUseCase(
  id: string,
  context: FertilizerUseCaseContext,
): Promise<Fertilizer> {
  return updateFertilizerUseCase(id, { isArchived: false }, context);
}