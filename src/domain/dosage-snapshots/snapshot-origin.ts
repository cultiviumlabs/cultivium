const SNAPSHOT_ORIGINS = [
  "USER_CREATION",
  "USER_REVISION",
  "FERTILIZER_REPLACEMENT",
  "PROGRAM_DUPLICATION",
  "SCHEMA_MIGRATION",
  "BACKUP_IMPORT",
] as const;

export type SnapshotOrigin = (typeof SNAPSHOT_ORIGINS)[number];

export function isSnapshotOrigin(value: string): value is SnapshotOrigin {
  return (SNAPSHOT_ORIGINS as readonly string[]).includes(value);
}