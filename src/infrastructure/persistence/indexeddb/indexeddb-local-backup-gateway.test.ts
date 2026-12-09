import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { BACKUP_COLLECTION_KEYS, createEmptyBackupEnvelope } from "../../../application/local-backup/backup-envelope";
import { buildMergeImportPlan } from "../../../application/local-backup/merge-import-plan";
import { validateBackupEnvelopeFromText } from "../../../application/local-backup/validate-backup-envelope";
import { buildDosageSnapshot } from "../../../domain/dosage-snapshots/build-dosage-snapshot";
import { resolveDosageSnapshotDependencies } from "../../../domain/dosage-snapshots/dosage-snapshot";
import { createFertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import { createTestFertilizer } from "../../../domain/fertilizers/fertilizer-test-fixtures";
import { createNutritionProgram } from "../../../domain/nutrition-programs/nutrition-program";
import { createWeek } from "../../../domain/nutrition-programs/week";
import { createRecipe } from "../../../domain/nutrition-programs/recipe";
import { initializeAppPersistence, resetAppPersistenceSingleton } from "./initialize-app-persistence";
import { IndexedDbLocalBackupGateway } from "./indexeddb-local-backup-gateway";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("IndexedDbLocalBackupGateway", () => {
  let dbName: string;

  beforeEach(() => {
    resetAppPersistenceSingleton();
    dbName = `cultivium-backup-test-${randomUUID()}`;
  });

  it("exports and restores the nine backup collections atomically", async () => {
    const persistence = await initializeAppPersistence({ dbName, seedDependencies: domain });
    const fertilizer = createTestFertilizer({ name: "Backup blend" }, domain);
    await persistence.fertilizerRepository.insert(fertilizer);

    const program = createNutritionProgram({ name: "Backup program" }, domain);
    await persistence.nutritionProgramRepository.insert(program);
    const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domain);
    await persistence.weekRepository.insert(week);
    const recipe = createRecipe({ weekId: week.id }, domain);
    await persistence.recipeRepository.insert(recipe);

    const gateway = new IndexedDbLocalBackupGateway(persistence.db, persistence.referenceRegistry);
    const exported = await gateway.exportEnvelope();
    expect(exported.nutrients.length).toBeGreaterThan(0);
    expect(exported.fertilizers).toHaveLength(1);
    expect(exported.nutritionPrograms).toHaveLength(1);
    expect(exported.weeks[0]?.nutritionProgramId).toBe(program.id);
    expect(exported.dosages).toEqual([]);

    const json = gateway.serializeEnvelope(exported);
    validateBackupEnvelopeFromText(json);

  await persistence.fertilizerRepository.remove(fertilizer.id);
    expect(await persistence.fertilizerRepository.findById(fertilizer.id)).toBeUndefined();

    const validated = validateBackupEnvelopeFromText(json);
    await gateway.replaceEnvelope(validated);
    expect(await persistence.fertilizerRepository.findById(fertilizer.id)).toBeDefined();
    expect((await persistence.nutritionProgramRepository.findById(program.id))?.name).toBe(
      "Backup program",
    );
  });

  it("exports orphan dosageSnapshots without an active dosage reference", async () => {
    const persistence = await initializeAppPersistence({ dbName, seedDependencies: domain });
    const snapshotDomain = resolveDosageSnapshotDependencies(domain);
    const nutrients = await persistence.nutrientRepository.list();
    const nitrogen = nutrients.find((nutrient) => nutrient.symbol === "N");
    if (nitrogen === undefined) {
      throw new Error("Expected seeded nitrogen nutrient.");
    }

    const fertilizer = createTestFertilizer({ name: "Orphan export" }, domain);
    await persistence.fertilizerRepository.insert(fertilizer);
    await persistence.fertilizerCompositionRepository.insert(
      createFertilizerComposition(
        {
          fertilizerId: fertilizer.id,
          nutrientId: nitrogen.id,
          nutrientSymbol: nitrogen.symbol,
          declaredValue: 12,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    );
    const program = createNutritionProgram({ name: "Export orphans" }, domain);
    await persistence.nutritionProgramRepository.insert(program);

    const orphanSnapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: await persistence.fertilizerCompositionRepository.findByFertilizerId(fertilizer.id),
        snapshotOrigin: "BACKUP_IMPORT",
        quantity: 1,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
      snapshotDomain,
    );
    await persistence.dosageSnapshotRepository.insert(orphanSnapshot);

    const gateway = new IndexedDbLocalBackupGateway(persistence.db, persistence.referenceRegistry);
    const exported = await gateway.exportEnvelope();
    expect(exported.dosageSnapshots.some((snapshot) => snapshot.id === orphanSnapshot.id)).toBe(true);
    validateBackupEnvelopeFromText(gateway.serializeEnvelope(exported));
  });

  it("merges backup records without removing existing rows with the same collection ids", async () => {
    const persistence = await initializeAppPersistence({ dbName, seedDependencies: domain });
    const localFertilizer = createTestFertilizer({ name: "Local only" }, domain);
    await persistence.fertilizerRepository.insert(localFertilizer);
    const localProgram = createNutritionProgram({ name: "Local program" }, domain);
    await persistence.nutritionProgramRepository.insert(localProgram);

    const incomingFertilizer = createTestFertilizer({ name: "Incoming only" }, domain);
    const incomingProgram = createNutritionProgram({ name: "Incoming program" }, domain);
    const incomingEnvelope = {
      ...createEmptyBackupEnvelope(),
      fertilizers: [
        {
          ...incomingFertilizer,
          name: incomingFertilizer.name,
        },
      ],
      nutritionPrograms: [incomingProgram],
    };

    const gateway = new IndexedDbLocalBackupGateway(persistence.db, persistence.referenceRegistry);
    const localEnvelope = await gateway.exportEnvelope();
    const plan = buildMergeImportPlan(incomingEnvelope, localEnvelope);
    expect(plan.fertilizers).toHaveLength(1);
    expect(plan.nutritionPrograms).toHaveLength(1);
    await gateway.mergeEnvelope(plan);

    expect(await persistence.fertilizerRepository.findById(localFertilizer.id)).toBeDefined();
    expect(await persistence.fertilizerRepository.findById(incomingFertilizer.id)).toBeDefined();
    expect((await persistence.nutritionProgramRepository.findById(localProgram.id))?.name).toBe(
      "Local program",
    );
    expect((await persistence.nutritionProgramRepository.findById(incomingProgram.id))?.name).toBe(
      "Incoming program",
    );
  });

  it("export JSON root exposes exactly the nine normative collections", async () => {
    const persistence = await initializeAppPersistence({ dbName, seedDependencies: domain });
    const gateway = new IndexedDbLocalBackupGateway(persistence.db, persistence.referenceRegistry);
    const exported = await gateway.exportEnvelope();
    const json = gateway.serializeEnvelope(exported);
    const root = JSON.parse(json) as Record<string, unknown>;
    expect(Object.keys(root).sort()).toEqual([...BACKUP_COLLECTION_KEYS].sort());
    for (const key of Object.keys(root)) {
      expect(Array.isArray(root[key])).toBe(true);
    }
  });
});