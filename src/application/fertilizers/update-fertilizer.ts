import {
  fertilizerNamesMatch,
  updateFertilizer,
  type Fertilizer,
  type UpdateFertilizerInput,
} from "../../domain/fertilizers/fertilizer";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export async function updateFertilizerUseCase(
  id: string,
  patch: UpdateFertilizerInput,
  context: FertilizerUseCaseContext,
): Promise<Fertilizer> {
  const current = await context.repository.findById(id);
  if (current === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }

  if (patch.name !== undefined) {
    const listed = await context.repository.list();
    const duplicate = listed.find(
      (item) => item.id !== id && fertilizerNamesMatch(item.name, patch.name!),
    );
    if (duplicate !== undefined) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.NAME_DUPLICATE,
        "A fertilizer with this name already exists.",
      );
    }
  }

  const updated = updateFertilizer(current, patch, context.domain);

  if (updated === current) {
    return current;
  }

  await context.repository.replace(updated);
  return updated;
}