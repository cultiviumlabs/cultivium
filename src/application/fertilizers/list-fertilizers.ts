import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export async function listFertilizersUseCase(
  context: FertilizerUseCaseContext,
): Promise<readonly Fertilizer[]> {
  return context.repository.list();
}