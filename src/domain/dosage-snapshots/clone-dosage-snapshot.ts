import {
  assertValidDosageSnapshotRecord,
  type DosageSnapshot,
  type DosageSnapshotDependencies,
  resolveDosageSnapshotDependencies,
} from "./dosage-snapshot";

export function cloneDosageSnapshotForProgramDuplication(
  source: DosageSnapshot,
  dependencies: Partial<DosageSnapshotDependencies> = {},
): DosageSnapshot {
  const env = resolveDosageSnapshotDependencies(dependencies);
  const clone: DosageSnapshot = {
    ...source,
    id: env.createId(),
    snapshotOrigin: "PROGRAM_DUPLICATION",
    createdAt: env.now().toISOString(),
  };
  assertValidDosageSnapshotRecord(clone);
  return clone;
}