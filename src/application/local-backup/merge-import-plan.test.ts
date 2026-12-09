import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import { createEmptyBackupEnvelope, type CultiviumBackupEnvelope } from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createNutrientSeed } from "../../domain/nutrients/seed";
import { buildMergeImportPlan } from "./merge-import-plan";
import { summarizeMergeImport } from "./merge-import-summary";
import { collectLocalBackupIds } from "./local-backup-ids";

const domainDeps = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T20:00:00.000Z"),
};

function nutrientEnvelope(extraNutrients: CultiviumBackupEnvelope["nutrients"] = []): CultiviumBackupEnvelope {
  const seeded = createNutrientSeed(domainDeps);
  return {
    ...createEmptyBackupEnvelope(),
    nutrients: [...seeded.map((n) => n), ...extraNutrients],
  };
}

describe("buildMergeImportPlan", () => {
  it("inserts only records whose id is absent locally", () => {
    const seeded = createNutrientSeed(domainDeps);
    const localNutrient = seeded[0]!;
    const incomingNutrient = seeded[1]!;
    const local: CultiviumBackupEnvelope = {
      ...createEmptyBackupEnvelope(),
      nutrients: [localNutrient],
    };
    const incoming: CultiviumBackupEnvelope = {
      ...createEmptyBackupEnvelope(),
      nutrients: [localNutrient, incomingNutrient],
    };

    const plan = buildMergeImportPlan(incoming, local);
    expect(plan.nutrients).toHaveLength(1);
    expect(plan.nutrients[0]?.id).toBe(incomingNutrient.id);

    const summary = summarizeMergeImport(incoming, collectLocalBackupIds(local));
    expect(summary.nutrients).toEqual({ toAdd: 1, skipped: 1 });
    expect(summary.totalToAdd).toBe(1);
  });

  it("allows empty plan when all ids already exist locally", () => {
    const localNutrient = createNutrientSeed(domainDeps)[0]!;
    const local: CultiviumBackupEnvelope = {
      ...createEmptyBackupEnvelope(),
      nutrients: [localNutrient],
    };
    const incoming: CultiviumBackupEnvelope = {
      ...createEmptyBackupEnvelope(),
      nutrients: [localNutrient],
    };

    const plan = buildMergeImportPlan(incoming, local);
    expect(plan.nutrients).toHaveLength(0);
    expect(summarizeMergeImport(incoming, collectLocalBackupIds(local)).totalToAdd).toBe(0);
  });

  it("rejects plan when new composition references missing ids", () => {
    const local = nutrientEnvelope();
    const incoming: CultiviumBackupEnvelope = {
      ...nutrientEnvelope(),
      fertilizerCompositions: [
        createFertilizerComposition(
          {
            fertilizerId: "00000000-0000-4000-8000-000000000088",
            nutrientId: local.nutrients[0]!.id,
            nutrientSymbol: local.nutrients[0]!.symbol,
            declaredValue: 10,
            concentrationBase: "PERCENT_MASS_MASS",
            chemicalForm: "N",
          },
          domainDeps,
        ),
      ],
    };

    expect(() => buildMergeImportPlan(incoming, local)).toThrow(ApplicationError);
    try {
      buildMergeImportPlan(incoming, local);
    } catch (error) {
      expect((error as ApplicationError).code).toBe(LocalBackupApplicationErrorCode.INVALID_ENVELOPE);
      expect((error as ApplicationError).message).toContain("missing fertilizer or nutrient");
    }
  });
});