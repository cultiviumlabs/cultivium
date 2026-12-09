import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";

export type DosageSnapshotRepository = {
  findById(id: string): Promise<DosageSnapshot | undefined>;
  listByFertilizerId(fertilizerId: string): Promise<readonly DosageSnapshot[]>;
  insert(snapshot: DosageSnapshot): Promise<void>;
  remove(id: string): Promise<void>;
};