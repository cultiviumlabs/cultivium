import { ApplicationError } from "../shared/application-error";
import { BACKUP_COLLECTION_KEYS } from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";

export function parseBackupJsonText(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.INVALID_JSON,
      "The selected file is not valid JSON.",
    );
  }
}

export function assertBackupRootShape(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.INVALID_ENVELOPE,
      "Backup root must be a JSON object.",
    );
  }

  const root = value as Record<string, unknown>;
  const keys = Object.keys(root);
  const allowed = new Set<string>(BACKUP_COLLECTION_KEYS);

  for (const key of keys) {
    if (!allowed.has(key)) {
      throw new ApplicationError(
        LocalBackupApplicationErrorCode.INVALID_ENVELOPE,
        `Backup contains unknown root property "${key}".`,
      );
    }
  }

  for (const key of BACKUP_COLLECTION_KEYS) {
    if (!(key in root)) {
      throw new ApplicationError(
        LocalBackupApplicationErrorCode.INVALID_ENVELOPE,
        `Backup is missing required collection "${key}".`,
      );
    }
    if (!Array.isArray(root[key])) {
      throw new ApplicationError(
        LocalBackupApplicationErrorCode.INVALID_ENVELOPE,
        `Collection "${key}" must be an array.`,
      );
    }
  }

  return root;
}