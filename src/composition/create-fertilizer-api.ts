import type { CreateFertilizerInput, Fertilizer, UpdateFertilizerInput } from "../domain/fertilizers/fertilizer";
import type { FertilizerComposition } from "../domain/fertilizer-compositions/fertilizer-composition";
import {
  archiveFertilizerUseCase,
  createFertilizerUseCase,
  createFertilizerWithCompositionsUseCase,
  deleteFertilizerUseCase,
  getFertilizerUseCase,
  listFertilizersUseCase,
  unarchiveFertilizerUseCase,
  updateFertilizerUseCase,
  updateFertilizerWithCompositionsUseCase,
  type CreateFertilizerWithCompositionsInput,
  type CreateFertilizerWithCompositionsResult,
  type UpdateFertilizerWithCompositionsInput,
  type UpdateFertilizerWithCompositionsResult,
} from "../application/fertilizers";
import type { FertilizerRegistrationRepository } from "../application/fertilizers/fertilizer-registration-repository";
import type { FertilizerCompositionRepository } from "../application/fertilizer-compositions/fertilizer-composition-repository";
import type { NutrientRepository } from "../application/nutrients/nutrient-repository";
import type { FertilizerCompositionDependencies } from "../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerPriceRepository } from "../application/fertilizer-prices/fertilizer-price-repository";
import type { FertilizerUseCaseContext } from "../application/fertilizers/use-case-deps";

export type FertilizerAppApiContext = FertilizerUseCaseContext & {
  compositionRepository: FertilizerCompositionRepository;
  nutrientRepository: NutrientRepository;
  registration: FertilizerRegistrationRepository;
  compositionDomain: Partial<FertilizerCompositionDependencies>;
  priceRepository?: FertilizerPriceRepository;
};

export type FertilizerAppApi = {
  list(): Promise<readonly Fertilizer[]>;
  get(id: string): Promise<Fertilizer>;
  create(input: CreateFertilizerInput): Promise<Fertilizer>;
  createWithCompositions(
    input: CreateFertilizerWithCompositionsInput,
  ): Promise<CreateFertilizerWithCompositionsResult>;
  update(id: string, input: UpdateFertilizerInput): Promise<Fertilizer>;
  updateWithCompositions(
    id: string,
    input: UpdateFertilizerWithCompositionsInput,
  ): Promise<UpdateFertilizerWithCompositionsResult>;
  archive(id: string): Promise<Fertilizer>;
  unarchive(id: string): Promise<Fertilizer>;
  delete(id: string): Promise<void>;
};

export function createFertilizerAppApi(context: FertilizerAppApiContext): FertilizerAppApi {
  return {
    list: () => listFertilizersUseCase(context),
    get: (id) => getFertilizerUseCase(id, context),
    create: (input) => createFertilizerUseCase(input, context),
    createWithCompositions: (input) =>
      createFertilizerWithCompositionsUseCase(input, {
        fertilizerRepository: context.repository,
        compositionRepository: context.compositionRepository,
        nutrientRepository: context.nutrientRepository,
        registration: context.registration,
        fertilizerDomain: context.domain,
        compositionDomain: context.compositionDomain,
      }),
    update: (id, input) => updateFertilizerUseCase(id, input, context),
    updateWithCompositions: (id, input) =>
      updateFertilizerWithCompositionsUseCase(id, input, {
        fertilizerRepository: context.repository,
        compositionRepository: context.compositionRepository,
        nutrientRepository: context.nutrientRepository,
        registration: context.registration,
        fertilizerDomain: context.domain,
        compositionDomain: context.compositionDomain,
      }),
    archive: (id) => archiveFertilizerUseCase(id, context),
    unarchive: (id) => unarchiveFertilizerUseCase(id, context),
    delete: (id) =>
      deleteFertilizerUseCase(id, {
        repository: context.repository,
        domain: context.domain,
        compositionRepository: context.compositionRepository,
        ...(context.priceRepository !== undefined ? { priceRepository: context.priceRepository } : {}),
      }),
  };
}