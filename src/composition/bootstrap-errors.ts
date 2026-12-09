import { IndexedDbError, IndexedDbErrorCode } from "../infrastructure/persistence/indexeddb/idb-errors";

export const BootstrapErrorCode = {
  STORAGE_UNAVAILABLE: "BOOTSTRAP_STORAGE_UNAVAILABLE",
  STORAGE_BLOCKED: "BOOTSTRAP_STORAGE_BLOCKED",
  STORAGE_INIT_FAILED: "BOOTSTRAP_STORAGE_INIT_FAILED",
  STORAGE_SCHEMA_INVALID: "BOOTSTRAP_STORAGE_SCHEMA_INVALID",
  UNKNOWN: "BOOTSTRAP_UNKNOWN",
} as const;

export type BootstrapErrorCodeValue = (typeof BootstrapErrorCode)[keyof typeof BootstrapErrorCode];

export type BootstrapError = {
  readonly code: BootstrapErrorCodeValue;
};

export function mapToBootstrapError(error: unknown): BootstrapError {
  if (error instanceof IndexedDbError) {
    switch (error.code) {
      case IndexedDbErrorCode.UNAVAILABLE:
        return { code: BootstrapErrorCode.STORAGE_UNAVAILABLE };
      case IndexedDbErrorCode.BLOCKED:
      case IndexedDbErrorCode.DELETE_BLOCKED:
        return { code: BootstrapErrorCode.STORAGE_BLOCKED };
      case IndexedDbErrorCode.SCHEMA_INVALID:
        return { code: BootstrapErrorCode.STORAGE_SCHEMA_INVALID };
      case IndexedDbErrorCode.OPEN_FAILED:
      case IndexedDbErrorCode.UPGRADE_FAILED:
      case IndexedDbErrorCode.OPERATION_FAILED:
      case IndexedDbErrorCode.TRANSACTION_FAILED:
      case IndexedDbErrorCode.TRANSACTION_ABORTED:
        return { code: BootstrapErrorCode.STORAGE_INIT_FAILED };
      default:
        return { code: BootstrapErrorCode.STORAGE_INIT_FAILED };
    }
  }

  if (error instanceof DOMException) {
    return { code: BootstrapErrorCode.STORAGE_INIT_FAILED };
  }

  return { code: BootstrapErrorCode.UNKNOWN };
}