import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";

export type FertilizerCompositionSyncMutation = {
  readonly add: readonly FertilizerComposition[];
  readonly update: readonly FertilizerComposition[];
  readonly remove: readonly string[];
};

export type FertilizerRegistrationRepository = {
  register(
    fertilizer: Fertilizer,
    compositions: readonly FertilizerComposition[],
  ): Promise<void>;
  syncUpdate(
    fertilizer: Fertilizer,
    previous: Fertilizer,
    mutations: FertilizerCompositionSyncMutation,
  ): Promise<void>;
};