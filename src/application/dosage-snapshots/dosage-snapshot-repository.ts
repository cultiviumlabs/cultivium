import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";

export type DosageSnapshotRepository = {
  findById(id: string): Promise<DosageSnapshot | undefined>;
  insert(snapshot: DosageSnapshot): Promise<void>;
};