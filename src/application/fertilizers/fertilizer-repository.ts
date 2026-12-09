import type { Fertilizer } from "../../domain/fertilizers/fertilizer";

export type FertilizerReferenceChecker = {
  isFertilizerReferenced(fertilizerId: string): boolean;
};

export type FertilizerRepository = {
  findById(id: string): Promise<Fertilizer | undefined>;
  list(): Promise<readonly Fertilizer[]>;
  insert(fertilizer: Fertilizer): Promise<void>;
  replace(fertilizer: Fertilizer): Promise<void>;
  remove(id: string): Promise<void>;
  isNameTaken(name: string, excludeId?: string): Promise<boolean>;
  hasReferences(id: string): Promise<boolean>;
};