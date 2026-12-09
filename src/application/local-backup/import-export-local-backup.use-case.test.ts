import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import {
  BACKUP_COLLECTION_KEYS,
  createEmptyBackupEnvelope,
  type CultiviumBackupEnvelope,
} from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { exportLocalBackupUseCase } from "./export-local-backup";
import { importLocalBackupUseCase } from "./import-local-backup";

class InMemoryLocalBackupGateway {
  private stored: CultiviumBackupEnvelope = createEmptyBackupEnvelope();
  replaceShouldFail = false;

  async exportEnvelope(): Promise<CultiviumBackupEnvelope> {
    return structuredClone(this.stored);
  }

  async replaceEnvelope(envelope: CultiviumBackupEnvelope): Promise<void> {
    if (this.replaceShouldFail) {
      throw new Error("Simulated IndexedDB replace failure");
    }
    this.stored = structuredClone(envelope);
  }

  serializeEnvelope(envelope: CultiviumBackupEnvelope): string {
    return JSON.stringify(envelope, null, 2);
  }

  seed(envelope: CultiviumBackupEnvelope): void {
    this.stored = structuredClone(envelope);
  }
}

describe("exportLocalBackupUseCase", () => {
  it("serializes all nine collections and builds filename from civil date", async () => {
    const gateway = new InMemoryLocalBackupGateway();
    const result = await exportLocalBackupUseCase(gateway);

    expect(result.filename).toMatch(/^cultivium-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const parsed = JSON.parse(result.json) as CultiviumBackupEnvelope;
    expect(Object.keys(parsed).sort()).toEqual([...BACKUP_COLLECTION_KEYS].sort());
    expect(result.summary.nutrients).toBe(0);
  });
});

describe("importLocalBackupUseCase", () => {
  it("replaces stored envelope after successful validation input", async () => {
    const gateway = new InMemoryLocalBackupGateway();
    const incoming = createEmptyBackupEnvelope();
    const summary = await importLocalBackupUseCase(incoming, gateway);
    expect(summary.dosageSnapshots).toBe(0);
    expect((await gateway.exportEnvelope()).dosageSnapshots).toEqual([]);
  });

  it("surfaces English restoration failure without wiping prior data when replace fails", async () => {
    const gateway = new InMemoryLocalBackupGateway();
    gateway.seed(createEmptyBackupEnvelope());
    gateway.replaceShouldFail = true;

    await expect(
      importLocalBackupUseCase(createEmptyBackupEnvelope(), gateway),
    ).rejects.toMatchObject({
      code: LocalBackupApplicationErrorCode.IMPORT_FAILED,
      message: expect.stringContaining("Restoration did not complete"),
    } satisfies Partial<ApplicationError>);

    expect((await gateway.exportEnvelope()).dosageSnapshots).toEqual([]);
  });
});