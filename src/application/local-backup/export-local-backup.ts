import { toCivilDateString } from "../../domain/fertilizer-prices/civil-date";
import { ApplicationError } from "../shared/application-error";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { summarizeBackupEnvelope, type BackupSummary } from "./backup-summary";
import type { CultiviumBackupEnvelope } from "./backup-envelope";
import type { LocalBackupIdsByCollection } from "./local-backup-ids";
import type { MergeImportPlan } from "./merge-import-plan";

export type LocalBackupGateway = {
  exportEnvelope(): Promise<CultiviumBackupEnvelope>;
  listLocalIdsByCollection(): Promise<LocalBackupIdsByCollection>;
  replaceEnvelope(envelope: CultiviumBackupEnvelope): Promise<void>;
  mergeEnvelope(plan: MergeImportPlan): Promise<void>;
  serializeEnvelope(envelope: CultiviumBackupEnvelope): string;
};

export type ExportLocalBackupResult = {
  readonly filename: string;
  readonly json: string;
  readonly summary: BackupSummary;
};

export async function exportLocalBackupUseCase(
  gateway: LocalBackupGateway,
): Promise<ExportLocalBackupResult> {
  try {
    const envelope = await gateway.exportEnvelope();
    const summary = summarizeBackupEnvelope(envelope);
    const date = toCivilDateString(new Date());
    return {
      filename: `cultivium-backup-${date}.json`,
      json: gateway.serializeEnvelope(envelope),
      summary,
    };
  } catch {
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.EXPORT_FAILED,
      "Could not export local backup.",
    );
  }
}