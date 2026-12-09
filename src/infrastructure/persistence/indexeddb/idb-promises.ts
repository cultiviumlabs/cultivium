import { IndexedDbError, IndexedDbErrorCode } from "./idb-errors";

function readDomError(request: IDBRequest): DOMException | undefined {
  const error = request.error;
  return error instanceof DOMException ? error : undefined;
}

export function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(
        readDomError(request) ??
          new IndexedDbError(
            "Local storage operation failed.",
            IndexedDbErrorCode.OPERATION_FAILED,
          ),
      );
    };
  });
}

export function idbTransactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onerror = () => {
      reject(
        transaction.error ??
          new IndexedDbError(
            "Local storage transaction failed.",
            IndexedDbErrorCode.TRANSACTION_FAILED,
          ),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ??
          new IndexedDbError(
            "Local storage transaction was aborted.",
            IndexedDbErrorCode.TRANSACTION_ABORTED,
          ),
      );
    };
  });
}