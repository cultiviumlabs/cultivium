export const IndexedDbErrorCode = {
  UNAVAILABLE: "IDB_UNAVAILABLE",
  OPEN_FAILED: "IDB_OPEN_FAILED",
  BLOCKED: "IDB_BLOCKED",
  UPGRADE_FAILED: "IDB_UPGRADE_FAILED",
  DELETE_BLOCKED: "IDB_DELETE_BLOCKED",
  OPERATION_FAILED: "IDB_OPERATION_FAILED",
  TRANSACTION_FAILED: "IDB_TRANSACTION_FAILED",
  TRANSACTION_ABORTED: "IDB_TRANSACTION_ABORTED",
  SCHEMA_INVALID: "IDB_SCHEMA_INVALID",
} as const;

export type IndexedDbErrorCodeValue = (typeof IndexedDbErrorCode)[keyof typeof IndexedDbErrorCode];

export class IndexedDbError extends Error {
  readonly code: IndexedDbErrorCodeValue;

  constructor(
    message: string,
    code: IndexedDbErrorCodeValue = IndexedDbErrorCode.OPERATION_FAILED,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "IndexedDbError";
    this.code = code;
  }
}

export function wrapIndexedDbFailure(
  operation: string,
  cause: unknown,
  code: IndexedDbErrorCodeValue = IndexedDbErrorCode.OPERATION_FAILED,
): IndexedDbError {
  if (cause instanceof IndexedDbError) {
    return cause;
  }

  if (cause instanceof DOMException) {
    return new IndexedDbError(
      `Failed to ${operation} local storage: ${cause.message}`,
      code,
      cause,
    );
  }

  if (cause instanceof Error) {
    return new IndexedDbError(
      `Failed to ${operation} local storage: ${cause.message}`,
      code,
      cause,
    );
  }

  return new IndexedDbError(`Failed to ${operation} local storage.`, code, cause);
}