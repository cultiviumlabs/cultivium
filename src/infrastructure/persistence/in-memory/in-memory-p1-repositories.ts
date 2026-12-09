import type { DosageSnapshotRepository } from "../../../application/dosage-snapshots/dosage-snapshot-repository";
import type { DosageRepository } from "../../../application/dosages/dosage-repository";
import type { FertilizerPriceRepository } from "../../../application/fertilizer-prices/fertilizer-price-repository";
import type { NutritionProgramRepository } from "../../../application/nutrition-programs/nutrition-program-repository";
import type { RecipeRepository } from "../../../application/nutrition-programs/recipe-repository";
import type { WeekRepository } from "../../../application/nutrition-programs/week-repository";
import type { DosageSnapshot } from "../../../domain/dosage-snapshots/dosage-snapshot";
import { assertValidDosageSnapshotRecord } from "../../../domain/dosage-snapshots/dosage-snapshot";
import type { FertilizerPrice } from "../../../domain/fertilizer-prices/fertilizer-price";
import { assertValidFertilizerPriceRecord } from "../../../domain/fertilizer-prices/fertilizer-price";
import type { Dosage } from "../../../domain/nutrition-programs/dosage";
import { assertValidDosageRecord } from "../../../domain/nutrition-programs/dosage";
import type { NutritionProgram } from "../../../domain/nutrition-programs/nutrition-program";
import { assertValidNutritionProgramRecord } from "../../../domain/nutrition-programs/nutrition-program";
import type { Recipe } from "../../../domain/nutrition-programs/recipe";
import { assertValidRecipeRecord } from "../../../domain/nutrition-programs/recipe";
import type { Week } from "../../../domain/nutrition-programs/week";
import { assertValidWeekRecord } from "../../../domain/nutrition-programs/week";

export class InMemoryNutritionProgramRepository implements NutritionProgramRepository {
  private readonly byId = new Map<string, NutritionProgram>();

  async findById(id: string): Promise<NutritionProgram | undefined> {
    return this.byId.get(id);
  }

  async list(): Promise<readonly NutritionProgram[]> {
    return [...this.byId.values()];
  }

  async insert(program: NutritionProgram): Promise<void> {
    assertValidNutritionProgramRecord(program);
    this.byId.set(program.id, program);
  }

  async replace(program: NutritionProgram): Promise<void> {
    assertValidNutritionProgramRecord(program);
    this.byId.set(program.id, program);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

export class InMemoryWeekRepository implements WeekRepository {
  private readonly byId = new Map<string, Week>();

  async findById(id: string): Promise<Week | undefined> {
    return this.byId.get(id);
  }

  async listByProgram(programId: string): Promise<readonly Week[]> {
    return [...this.byId.values()].filter((week) => week.programId === programId);
  }

  async insert(week: Week): Promise<void> {
    assertValidWeekRecord(week);
    this.byId.set(week.id, week);
  }

  async update(week: Week): Promise<void> {
    assertValidWeekRecord(week);
    if (!this.byId.has(week.id)) {
      throw new Error(`Week ${week.id} was not found.`);
    }
    this.byId.set(week.id, week);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

export class InMemoryRecipeRepository implements RecipeRepository {
  private readonly byId = new Map<string, Recipe>();

  async findById(id: string): Promise<Recipe | undefined> {
    return this.byId.get(id);
  }

  async findByWeekId(weekId: string): Promise<Recipe | undefined> {
    return [...this.byId.values()].find((recipe) => recipe.weekId === weekId);
  }

  async insert(recipe: Recipe): Promise<void> {
    assertValidRecipeRecord(recipe);
    this.byId.set(recipe.id, recipe);
  }

  async update(recipe: Recipe): Promise<void> {
    assertValidRecipeRecord(recipe);
    if (!this.byId.has(recipe.id)) {
      throw new Error("Recipe was not found.");
    }
    this.byId.set(recipe.id, recipe);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

export class InMemoryDosageRepository implements DosageRepository {
  private readonly byId = new Map<string, Dosage>();

  async findById(id: string): Promise<Dosage | undefined> {
    return this.byId.get(id);
  }

  async listByRecipe(recipeId: string): Promise<readonly Dosage[]> {
    return [...this.byId.values()].filter((dosage) => dosage.recipeId === recipeId);
  }

  async listByFertilizer(fertilizerId: string): Promise<readonly Dosage[]> {
    return [...this.byId.values()].filter((dosage) => dosage.fertilizerId === fertilizerId);
  }

  async insert(dosage: Dosage): Promise<void> {
    assertValidDosageRecord(dosage);
    this.byId.set(dosage.id, dosage);
  }

  async replace(dosage: Dosage): Promise<void> {
    assertValidDosageRecord(dosage);
    this.byId.set(dosage.id, dosage);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }

  hasFertilizerUsage(fertilizerId: string): boolean {
    return [...this.byId.values()].some((dosage) => dosage.fertilizerId === fertilizerId);
  }
}

export class InMemoryDosageSnapshotRepository implements DosageSnapshotRepository {
  private readonly byId = new Map<string, DosageSnapshot>();

  async findById(id: string): Promise<DosageSnapshot | undefined> {
    return this.byId.get(id);
  }

  async listByFertilizerId(fertilizerId: string): Promise<readonly DosageSnapshot[]> {
    return [...this.byId.values()].filter((snapshot) => snapshot.fertilizerId === fertilizerId);
  }

  async insert(snapshot: DosageSnapshot): Promise<void> {
    assertValidDosageSnapshotRecord(snapshot);
    this.byId.set(snapshot.id, snapshot);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }

  hasFertilizerUsage(fertilizerId: string): boolean {
    return [...this.byId.values()].some((snapshot) => snapshot.fertilizerId === fertilizerId);
  }

  hasNutrientUsage(nutrientId: string): boolean {
    return [...this.byId.values()].some((snapshot) =>
      snapshot.compositionEntries.some((entry) => entry.nutrientId === nutrientId),
    );
  }

  list(): readonly DosageSnapshot[] {
    return [...this.byId.values()];
  }
}

export class InMemoryFertilizerPriceRepository implements FertilizerPriceRepository {
  private readonly byId = new Map<string, FertilizerPrice>();

  async findById(id: string): Promise<FertilizerPrice | undefined> {
    return this.byId.get(id);
  }

  async listByFertilizer(fertilizerId: string): Promise<readonly FertilizerPrice[]> {
    return [...this.byId.values()].filter((price) => price.fertilizerId === fertilizerId);
  }

  async list(): Promise<readonly FertilizerPrice[]> {
    return [...this.byId.values()];
  }

  async insert(price: FertilizerPrice): Promise<void> {
    assertValidFertilizerPriceRecord(price);
    this.byId.set(price.id, price);
  }

  async remove(id: string): Promise<void> {
    this.byId.delete(id);
  }

  hasForFertilizer(fertilizerId: string): boolean {
    return [...this.byId.values()].some((price) => price.fertilizerId === fertilizerId);
  }
}