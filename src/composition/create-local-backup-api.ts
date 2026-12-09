import {
  exportLocalBackupUseCase,
  importLocalBackupUseCase,
  validateLocalBackupTextUseCase,
} from "../application/local-backup";
import type { LocalBackupGateway } from "../application/local-backup/export-local-backup";

export type LocalBackupAppApi = {
  exportBackup: () => ReturnType<typeof exportLocalBackupUseCase>;
  validateBackupText: (text: string) => ReturnType<typeof validateLocalBackupTextUseCase>;
  importBackup: (envelope: Parameters<typeof importLocalBackupUseCase>[0]) => ReturnType<
    typeof importLocalBackupUseCase
  >;
};

export function createLocalBackupAppApi(gateway: LocalBackupGateway): LocalBackupAppApi {
  return {
    exportBackup: () => exportLocalBackupUseCase(gateway),
    validateBackupText: (text) => validateLocalBackupTextUseCase(text),
    importBackup: (envelope) => importLocalBackupUseCase(envelope, gateway),
  };
}