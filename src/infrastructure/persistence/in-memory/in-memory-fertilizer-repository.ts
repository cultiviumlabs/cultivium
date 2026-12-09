import { ApplicationError } from "../../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../../application/fertilizers/fertilizer-errors";
import type {
  FertilizerReferenceChecker,
  FertilizerRepository,
} from "../../../application/fertilizers/fertilizer-repository";
import {
  assertValidFertilizerRecord,
  fertilizerNamesMatch,
  type Fertilizer,
} from "../../../domain/fertilizers/fertilizer";

export type InMemoryFertilizerRepositoryOptions = {
  initial?: readonly Fertilizer[];
  referenceChecker?: FertilizerReferenceChecker;
};

const noopReferenceChecker: FertilizerReferenceChecker = {
  isFertilizerReferenced: () => false,
};

export class InMemoryFertilizerRepository implements FertilizerRepository {
  private readonly byId = new Map<string, Fertilizer>();
  private readonly referenceChecker: FertilizerReferenceChecker;

  constructor(options: InMemoryFertilizerRepositoryOptions = {}) {
    this.referenceChecker = options.referenceChecker ?? noopReferenceChecker;
    for (const fertilizer of options.initial ?? []) {
      assertValidFertilizerRecord(fertilizer);
      this.byId.set(fertilizer.id, fertilizer);
    }
  }

  async findById(id: string): Promise<Fertilizer | undefined> {
    return this.byId.get(id);
  }

  async list(): Promise<readonly Fertilizer[]> {
    return [...this.byId.values()];
  }

  async insert(fertilizer: Fertilizer): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    if (this.byId.has(fertilizer.id)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.PERSIST_CONFLICT,
        "A fertilizer with this identifier already exists.",
      );
    }
    await this.assertNameUniqueness(fertilizer.name, fertilizer.id);
    this.byId.set(fertilizer.id, fertilizer);
  }

  async replace(fertilizer: Fertilizer): Promise<void> {
    assertValidFertilizerRecord(fertilizer);
    if (!this.byId.has(fertilizer.id)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.NOT_FOUND,
        "Fertilizer was not found.",
      );
    }
    await this.assertNameUniqueness(fertilizer.name, fertilizer.id);
    this.byId.set(fertilizer.id, fertilizer);
  }

  async remove(id: string): Promise<void> {
    if (!this.byId.delete(id)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.NOT_FOUND,
        "Fertilizer was not found.",
      );
    }
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    for (const fertilizer of this.byId.values()) {
      if (excludeId !== undefined && fertilizer.id === excludeId) {
        continue;
      }
      if (fertilizerNamesMatch(fertilizer.name, name)) {
        return true;
      }
    }
    return false;
  }

  async hasReferences(id: string): Promise<boolean> {
    return this.referenceChecker.isFertilizerReferenced(id);
  }

  private async assertNameUniqueness(name: string, excludeId: string): Promise<void> {
    if (await this.isNameTaken(name, excludeId)) {
      throw new ApplicationError(
        FertilizerApplicationErrorCode.PERSIST_CONFLICT,
        "A fertilizer with this name already exists.",
      );
    }
  }
}