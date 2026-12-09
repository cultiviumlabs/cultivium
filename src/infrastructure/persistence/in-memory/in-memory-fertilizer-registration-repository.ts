import type {
  FertilizerCompositionSyncMutation,
  FertilizerRegistrationRepository,
} from "../../../application/fertilizers/fertilizer-registration-repository";
import type { FertilizerCompositionRepository } from "../../../application/fertilizer-compositions/fertilizer-composition-repository";
import type { FertilizerRepository } from "../../../application/fertilizers/fertilizer-repository";
import type { FertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import type { Fertilizer } from "../../../domain/fertilizers/fertilizer";

export class InMemoryFertilizerRegistrationRepository implements FertilizerRegistrationRepository {
  constructor(
    private readonly fertilizerRepository: FertilizerRepository,
    private readonly compositionRepository: FertilizerCompositionRepository,
  ) {}

  async register(
    fertilizer: Fertilizer,
    compositions: readonly FertilizerComposition[],
  ): Promise<void> {
    await this.fertilizerRepository.insert(fertilizer);

    const insertedCompositionIds: string[] = [];
    try {
      for (const composition of compositions) {
        await this.compositionRepository.insert(composition);
        insertedCompositionIds.push(composition.id);
      }
    } catch (error) {
      for (const compositionId of insertedCompositionIds) {
        try {
          await this.compositionRepository.remove(compositionId);
        } catch {
          // Best-effort rollback for in-memory tests.
        }
      }
      try {
        await this.fertilizerRepository.remove(fertilizer.id);
      } catch {
        // Best-effort rollback for in-memory tests.
      }
      throw error;
    }
  }

  async syncUpdate(
    fertilizer: Fertilizer,
    previous: Fertilizer,
    mutations: FertilizerCompositionSyncMutation,
  ): Promise<void> {
    const removed: FertilizerComposition[] = [];
    const addedIds: string[] = [];
    const previousById = new Map<string, FertilizerComposition>();
    let fertilizerRollback: Fertilizer | undefined;

    try {
      for (const compositionId of mutations.remove) {
        const existing = await this.compositionRepository.findById(compositionId);
        if (existing !== undefined) {
          removed.push(existing);
        }
        await this.compositionRepository.remove(compositionId);
      }

      for (const composition of mutations.update) {
        const before = await this.compositionRepository.findById(composition.id);
        if (before !== undefined) {
          previousById.set(composition.id, before);
        }
        await this.compositionRepository.replace(composition);
      }

      for (const composition of mutations.add) {
        await this.compositionRepository.insert(composition);
        addedIds.push(composition.id);
      }

      if (fertilizer !== previous) {
        fertilizerRollback = previous;
        await this.fertilizerRepository.replace(fertilizer);
      }
    } catch (error) {
      if (fertilizerRollback !== undefined) {
        try {
          await this.fertilizerRepository.replace(fertilizerRollback);
        } catch {
          // Best-effort rollback for in-memory tests.
        }
      }

      for (const compositionId of [...addedIds].reverse()) {
        try {
          await this.compositionRepository.remove(compositionId);
        } catch {
          // Best-effort rollback for in-memory tests.
        }
      }

      for (const [compositionId, composition] of [...previousById.entries()].reverse()) {
        try {
          await this.compositionRepository.replace(composition);
        } catch {
          // Best-effort rollback for in-memory tests.
        }
      }

      for (const composition of [...removed].reverse()) {
        try {
          await this.compositionRepository.insert(composition);
        } catch {
          // Best-effort rollback for in-memory tests.
        }
      }

      throw error;
    }
  }
}