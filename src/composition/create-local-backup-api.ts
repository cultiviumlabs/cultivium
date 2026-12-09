import {
  exportLocalBackupUseCase,
  importLocalBackupUseCase,
  prepareMergeImportPreview,
  validateLocalBackupTextUseCase,
} from "../application/local-backup";
import type { ImportLocalBackupOptions } from "../application/local-backup/import-local-backup";
import type { LocalBackupGateway } from "../application/local-backup/export-local-backup";
import type { CultiviumBackupEnvelope } from "../application/local-backup/backup-envelope";

export type LocalBackupAppApi = {
  exportBackup: () => ReturnType<typeof exportLocalBackupUseCase>;
  validateBackupText: (text: string) => ReturnType<typeof validateLocalBackupTextUseCase>;
  prepareMergeImportPreview: (envelope: CultiviumBackupEnvelope) => ReturnType<
    typeof prepareMergeImportPreview
  >;
  importBackup: (
    envelope: CultiviumBackupEnvelope,
    options?: ImportLocalBackupOptions,
  ) => ReturnType<typeof importLocalBackupUseCase>;
};

export function createLocalBackupAppApi(gateway: LocalBackupGateway): LocalBackupAppApi {
  return {
    exportBackup: () => exportLocalBackupUseCase(gateway),
    validateBackupText: (text) => validateLocalBackupTextUseCase(text),
    prepareMergeImportPreview: (envelope) => prepareMergeImportPreview(envelope, gateway),
    importBackup: (envelope, options) => importLocalBackupUseCase(envelope, gateway, options),
  };
}