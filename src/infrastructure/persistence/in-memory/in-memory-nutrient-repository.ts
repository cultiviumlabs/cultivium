import { ApplicationError } from "../../../application/shared/application-error";
import { NutrientApplicationErrorCode } from "../../../application/nutrients/nutrient-errors";
import type {
  NutrientReferenceChecker,
  NutrientRepository,
} from "../../../application/nutrients/nutrient-repository";
import { assertValidNutrientRecord, type Nutrient } from "../../../domain/nutrients/nutrient";
import { namesMatch, symbolsMatch } from "../../../domain/shared/text";

export type InMemoryNutrientRepositoryOptions = {
  initial?: readonly Nutrient[];
  referenceChecker?: NutrientReferenceChecker;
};

const noopReferenceChecker: NutrientReferenceChecker = {
  isNutrientReferenced: () => false,
};

export class InMemoryNutrientRepository implements NutrientRepository {
  private readonly byId = new Map<string, Nutrient>();
  private readonly referenceChecker: NutrientReferenceChecker;

  constructor(options: InMemoryNutrientRepositoryOptions = {}) {
    this.referenceChecker = options.referenceChecker ?? noopReferenceChecker;
    for (const nutrient of options.initial ?? []) {
      assertValidNutrientRecord(nutrient);
      this.byId.set(nutrient.id, nutrient);
    }
  }

  async findById(id: string): Promise<Nutrient | undefined> {
    return this.byId.get(id);
  }

  async list(): Promise<readonly Nutrient[]> {
    return [...this.byId.values()];
  }

  async insert(nutrient: Nutrient): Promise<void> {
    assertValidNutrientRecord(nutrient);
    if (this.byId.has(nutrient.id)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this identifier already exists.",
      );
    }
    await this.assertUniqueness(nutrient);
    this.byId.set(nutrient.id, nutrient);
  }

  async replace(nutrient: Nutrient): Promise<void> {
    assertValidNutrientRecord(nutrient);
    if (!this.byId.has(nutrient.id)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.NOT_FOUND,
        "Nutrient was not found.",
      );
    }
    await this.assertUniqueness(nutrient);
    this.byId.set(nutrient.id, nutrient);
  }

  async remove(id: string): Promise<void> {
    if (!this.byId.delete(id)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.NOT_FOUND,
        "Nutrient was not found.",
      );
    }
  }

  async isNameTaken(name: string, excludeId?: string): Promise<boolean> {
    for (const nutrient of this.byId.values()) {
      if (excludeId !== undefined && nutrient.id === excludeId) {
        continue;
      }
      if (namesMatch(nutrient.name, name)) {
        return true;
      }
    }
    return false;
  }

  async isSymbolTaken(symbol: string, excludeId?: string): Promise<boolean> {
    for (const nutrient of this.byId.values()) {
      if (excludeId !== undefined && nutrient.id === excludeId) {
        continue;
      }
      if (symbolsMatch(nutrient.symbol, symbol)) {
        return true;
      }
    }
    return false;
  }

  async hasReferences(id: string): Promise<boolean> {
    return this.referenceChecker.isNutrientReferenced(id);
  }

  private async assertUniqueness(nutrient: Nutrient): Promise<void> {
    if (await this.isNameTaken(nutrient.name, nutrient.id)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this name already exists.",
      );
    }
    if (await this.isSymbolTaken(nutrient.symbol, nutrient.id)) {
      throw new ApplicationError(
        NutrientApplicationErrorCode.PERSIST_CONFLICT,
        "A nutrient with this chemical symbol already exists.",
      );
    }
  }
}