import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import {
  BACKUP_COLLECTION_KEYS,
  createEmptyBackupEnvelope,
  type CultiviumBackupEnvelope,
} from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { createNutrientSeed } from "../../domain/nutrients/seed";
import { exportLocalBackupUseCase } from "./export-local-backup";
import { importLocalBackupUseCase } from "./import-local-backup";
import { collectLocalBackupIds } from "./local-backup-ids";
import { buildMergeImportPlan } from "./merge-import-plan";
import { prepareMergeImportPreview } from "./prepare-merge-import-preview";

const domainDeps = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T20:00:00.000Z"),
};

class InMemoryLocalBackupGateway {
  private stored: CultiviumBackupEnvelope = createEmptyBackupEnvelope();
  replaceShouldFail = false;
  mergeShouldFail = false;

  async exportEnvelope(): Promise<CultiviumBackupEnvelope> {
    return structuredClone(this.stored);
  }

  async listLocalIdsByCollection() {
    return collectLocalBackupIds(this.stored);
  }

  async replaceEnvelope(envelope: CultiviumBackupEnvelope): Promise<void> {
    if (this.replaceShouldFail) {
      throw new Error("Simulated IndexedDB replace failure");
    }
    this.stored = structuredClone(envelope);
  }

  async mergeEnvelope(plan: CultiviumBackupEnvelope): Promise<void> {
    if (this.mergeShouldFail) {
      throw new Error("Simulated IndexedDB merge failure");
    }
    const merged = structuredClone(this.stored);
    const mutable = merged as {
      -readonly [K in keyof CultiviumBackupEnvelope]: CultiviumBackupEnvelope[K];
    };
    for (const key of BACKUP_COLLECTION_KEYS) {
      const current = [...merged[key]] as Array<(typeof merged)[typeof key][number]>;
      const additions = [...plan[key]] as Array<(typeof plan)[typeof key][number]>;
      (mutable as Record<typeof key, unknown>)[key] = [...current, ...additions];
    }
    this.stored = merged;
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
    const { summary } = await importLocalBackupUseCase(incoming, gateway);
    expect(summary.dosageSnapshots).toBe(0);
    expect((await gateway.exportEnvelope()).dosageSnapshots).toEqual([]);
  });

  it("merges only records with new ids", async () => {
    const gateway = new InMemoryLocalBackupGateway();
    const seeded = createNutrientSeed(domainDeps);
    const existing = seeded[0]!;
    const incoming = seeded[1]!;
    gateway.seed({ ...createEmptyBackupEnvelope(), nutrients: [existing] });

    const fileEnvelope = {
      ...createEmptyBackupEnvelope(),
      nutrients: [existing, incoming],
    };
    const preview = await prepareMergeImportPreview(fileEnvelope, gateway);
    expect(preview.mergeSummary.nutrients).toEqual({ toAdd: 1, skipped: 1 });

    const plan = buildMergeImportPlan(fileEnvelope, await gateway.exportEnvelope());
    await gateway.mergeEnvelope(plan);
    const nutrients = (await gateway.exportEnvelope()).nutrients;
    expect(nutrients).toHaveLength(2);
    expect(nutrients.find((item) => item.id === existing.id)?.name).toBe(existing.name);
  });

  it("surfaces English restoration failure when merge fails", async () => {
    const gateway = new InMemoryLocalBackupGateway();
    gateway.mergeShouldFail = true;
    const incoming = createNutrientSeed(domainDeps)[0]!;
    const fileEnvelope = { ...createEmptyBackupEnvelope(), nutrients: [incoming] };

    await expect(importLocalBackupUseCase(fileEnvelope, gateway, { mode: "merge" })).rejects.toMatchObject({
      code: LocalBackupApplicationErrorCode.IMPORT_FAILED,
      message: expect.stringContaining("Restoration did not complete"),
    } satisfies Partial<ApplicationError>);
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