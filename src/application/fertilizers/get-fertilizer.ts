import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export async function getFertilizerUseCase(
  id: string,
  context: FertilizerUseCaseContext,
): Promise<Fertilizer> {
  const fertilizer = await context.repository.findById(id);
  if (fertilizer === undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NOT_FOUND,
      "Fertilizer was not found.",
    );
  }
  return fertilizer;
}