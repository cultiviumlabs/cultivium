import type { CultiviumBackupEnvelope } from "./backup-envelope";
import type { BackupSummary } from "./backup-summary";
import { summarizeBackupEnvelope } from "./backup-summary";
import type { LocalBackupGateway } from "./export-local-backup";
import { collectLocalBackupIds } from "./local-backup-ids";
import { buildMergeImportPlan } from "./merge-import-plan";
import type { MergeImportSummary } from "./merge-import-summary";
import { summarizeMergeImport } from "./merge-import-summary";

export type MergeImportPreview = {
  readonly fileSummary: BackupSummary;
  readonly mergeSummary: MergeImportSummary;
};

export async function prepareMergeImportPreview(
  envelope: CultiviumBackupEnvelope,
  gateway: LocalBackupGateway,
): Promise<MergeImportPreview> {
  const local = await gateway.exportEnvelope();
  buildMergeImportPlan(envelope, local);
  const localIds = await gateway.listLocalIdsByCollection();
  return {
    fileSummary: summarizeBackupEnvelope(envelope),
    mergeSummary: summarizeMergeImport(envelope, localIds),
  };
}