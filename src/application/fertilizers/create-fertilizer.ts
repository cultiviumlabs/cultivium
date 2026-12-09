import {
  createFertilizer,
  type CreateFertilizerInput,
  type Fertilizer,
  fertilizerNamesMatch,
} from "../../domain/fertilizers/fertilizer";
import { ApplicationError } from "../shared/application-error";
import { FertilizerApplicationErrorCode } from "./fertilizer-errors";
import type { FertilizerUseCaseContext } from "./use-case-deps";

export async function createFertilizerUseCase(
  input: CreateFertilizerInput,
  context: FertilizerUseCaseContext,
): Promise<Fertilizer> {
  const listed = await context.repository.list();
  const duplicate = listed.find((item) => fertilizerNamesMatch(item.name, input.name));
  if (duplicate !== undefined) {
    throw new ApplicationError(
      FertilizerApplicationErrorCode.NAME_DUPLICATE,
      "A fertilizer with this name already exists.",
    );
  }

  const fertilizer = createFertilizer(input, context.domain);
  await context.repository.insert(fertilizer);
  return fertilizer;
}