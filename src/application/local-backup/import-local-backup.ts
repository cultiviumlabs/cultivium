import { ApplicationError } from "../shared/application-error";
import type { CultiviumBackupEnvelope } from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import type { LocalBackupGateway } from "./export-local-backup";
import { summarizeBackupEnvelope, type BackupSummary } from "./backup-summary";
import { validateBackupEnvelopeFromText } from "./validate-backup-envelope";

export type ValidateLocalBackupResult = {
  readonly envelope: CultiviumBackupEnvelope;
  readonly summary: BackupSummary;
};

export function validateLocalBackupTextUseCase(text: string): ValidateLocalBackupResult {
  const envelope = validateBackupEnvelopeFromText(text);
  return {
    envelope,
    summary: summarizeBackupEnvelope(envelope),
  };
}

function isIndexedDbConstraintFailure(cause: unknown): boolean {
  if (!(cause instanceof DOMException)) {
    return false;
  }
  return cause.name === "ConstraintError";
}

function nestedCause(cause: unknown): unknown {
  if (typeof cause === "object" && cause !== null && "cause" in cause) {
    return (cause as { cause?: unknown }).cause;
  }
  return undefined;
}

function importFailureMessage(cause: unknown): string {
  const constraintCause = nestedCause(cause);
  if (isIndexedDbConstraintFailure(constraintCause) || isIndexedDbConstraintFailure(cause)) {
    return "Restoration failed because the backup contains duplicate fertilizer names or duplicate composition entries for the same nutrient. Resolve those conflicts in the file or export a new backup, then try again.";
  }

  if (cause instanceof Error && cause.message.length > 0) {
    return `Restoration did not complete: ${cause.message} Your previous local data should still be available if the replace transaction was aborted.`;
  }

  return "Restoration did not complete. Your previous local data should still be available.";
}

export async function importLocalBackupUseCase(
  envelope: CultiviumBackupEnvelope,
  gateway: LocalBackupGateway,
): Promise<BackupSummary> {
  try {
    await gateway.replaceEnvelope(envelope);
    return summarizeBackupEnvelope(envelope);
  } catch (cause) {
    if (cause instanceof ApplicationError) {
      throw cause;
    }
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.IMPORT_FAILED,
      importFailureMessage(cause),
    );
  }
}