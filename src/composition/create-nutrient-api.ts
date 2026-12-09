import type { CreateNutrientInput, Nutrient, UpdateNutrientInput } from "../domain/nutrients/nutrient";
import {
  archiveNutrientUseCase,
  createNutrientUseCase,
  deleteNutrientUseCase,
  getNutrientUseCase,
  listNutrientsUseCase,
  unarchiveNutrientUseCase,
  updateNutrientUseCase,
} from "../application/nutrients";
import type { NutrientUseCaseContext } from "../application/nutrients/use-case-deps";

export type NutrientAppApi = {
  list(): Promise<readonly Nutrient[]>;
  get(id: string): Promise<Nutrient>;
  create(input: CreateNutrientInput): Promise<Nutrient>;
  update(id: string, input: UpdateNutrientInput): Promise<Nutrient>;
  archive(id: string): Promise<Nutrient>;
  unarchive(id: string): Promise<Nutrient>;
  delete(id: string): Promise<void>;
};

export function createNutrientAppApi(context: NutrientUseCaseContext): NutrientAppApi {
  return {
    list: () => listNutrientsUseCase(context),
    get: (id) => getNutrientUseCase(id, context),
    create: (input) => createNutrientUseCase(input, context),
    update: (id, input) => updateNutrientUseCase(id, input, context),
    archive: (id) => archiveNutrientUseCase(id, context),
    unarchive: (id) => unarchiveNutrientUseCase(id, context),
    delete: (id) => deleteNutrientUseCase(id, context),
  };
}