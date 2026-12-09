import type { FertilizerDependencies } from "../../domain/fertilizers/fertilizer";
import type { FertilizerRepository } from "./fertilizer-repository";

export type FertilizerUseCaseContext = {
  repository: FertilizerRepository;
  domain: Partial<FertilizerDependencies>;
};