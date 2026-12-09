import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../../../application/fertilizer-compositions/fertilizer-composition-errors";
import type { FertilizerCompositionRepository } from "../../../application/fertilizer-compositions/fertilizer-composition-repository";
import {
  assertValidFertilizerCompositionRecord,
  type FertilizerComposition,
} from "../../../domain/fertilizer-compositions/fertilizer-composition";

export type InMemoryFertilizerCompositionRepositoryOptions = {
  initial?: readonly FertilizerComposition[];
};

function pairKey(fertilizerId: string, nutrientId: string): string {
  return `${fertilizerId}\0${nutrientId}`;
}

export class InMemoryFertilizerCompositionRepository implements FertilizerCompositionRepository {
  private readonly byId = new Map<string, FertilizerComposition>();
  private readonly byPair = new Map<string, string>();

  constructor(options: InMemoryFertilizerCompositionRepositoryOptions = {}) {
    for (const composition of options.initial ?? []) {
      assertValidFertilizerCompositionRecord(composition);
      this.byId.set(composition.id, composition);
      this.byPair.set(pairKey(composition.fertilizerId, composition.nutrientId), composition.id);
    }
  }

  async findById(id: string): Promise<FertilizerComposition | undefined> {
    return this.byId.get(id);
  }

  async findByFertilizerId(fertilizerId: string): Promise<readonly FertilizerComposition[]> {
    return [...this.byId.values()].filter((item) => item.fertilizerId === fertilizerId);
  }

  async findByFertilizerAndNutrient(
    fertilizerId: string,
    nutrientId: string,
  ): Promise<FertilizerComposition | undefined> {
    const compositionId = this.byPair.get(pairKey(fertilizerId, nutrientId));
    if (compositionId === undefined) {
      return undefined;
    }
    return this.byId.get(compositionId);
  }

  async insert(composition: FertilizerComposition): Promise<void> {
    assertValidFertilizerCompositionRecord(composition);
    if (this.byId.has(composition.id)) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
        "A composition declaration with this identifier already exists.",
      );
    }
    const key = pairKey(composition.fertilizerId, composition.nutrientId);
    if (this.byPair.has(key)) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
        "This fertilizer already has a composition declaration for this nutrient.",
      );
    }
    this.byId.set(composition.id, composition);
    this.byPair.set(key, composition.id);
  }

  async replace(composition: FertilizerComposition): Promise<void> {
    assertValidFertilizerCompositionRecord(composition);
    const current = this.byId.get(composition.id);
    if (current === undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NOT_FOUND,
        "Composition declaration was not found.",
      );
    }
    this.byId.set(composition.id, composition);
  }

  async remove(id: string): Promise<void> {
    const current = this.byId.get(id);
    if (current === undefined) {
      throw new ApplicationError(
        FertilizerCompositionApplicationErrorCode.NOT_FOUND,
        "Composition declaration was not found.",
      );
    }
    this.byPair.delete(pairKey(current.fertilizerId, current.nutrientId));
    this.byId.delete(id);
  }

  hasCompositionForFertilizer(fertilizerId: string): boolean {
    for (const composition of this.byId.values()) {
      if (composition.fertilizerId === fertilizerId) {
        return true;
      }
    }
    return false;
  }

  hasCompositionForNutrient(nutrientId: string): boolean {
    for (const composition of this.byId.values()) {
      if (composition.nutrientId === nutrientId) {
        return true;
      }
    }
    return false;
  }
}