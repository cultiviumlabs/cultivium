import { ApplicationError } from "../shared/application-error";
import {
  BACKUP_COLLECTION_KEYS,
  type BackupCollectionKey,
  type BackupWeekRecord,
  type CultiviumBackupEnvelope,
  createEmptyBackupEnvelope,
} from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { collectLocalBackupIds } from "./local-backup-ids";
import { normalizeFertilizerNameForComparison } from "../../domain/fertilizers/fertilizer";

export type MergeImportPlan = CultiviumBackupEnvelope;

function mergePlanInvalid(message: string): never {
  throw new ApplicationError(LocalBackupApplicationErrorCode.INVALID_ENVELOPE, message);
}

function partitionCollection<T extends { readonly id: string }>(
  items: readonly T[],
  localIds: ReadonlySet<string>,
): T[] {
  const toInsert: T[] = [];
  for (const item of items) {
    if (!localIds.has(item.id)) {
      toInsert.push(item);
    }
  }
  return toInsert;
}

export function buildMergeImportPlan(
  incoming: CultiviumBackupEnvelope,
  local: CultiviumBackupEnvelope,
): MergeImportPlan {
  const localIds = collectLocalBackupIds(local);
  const plan = createEmptyBackupEnvelope();
  const partitioned = plan as unknown as Record<BackupCollectionKey, Array<{ readonly id: string }>>;

  for (const key of BACKUP_COLLECTION_KEYS) {
    partitioned[key] = partitionCollection(
      incoming[key] as ReadonlyArray<{ readonly id: string }>,
      localIds[key],
    );
  }

  assertMergeImportPlanIntegrity(incoming, local, plan as MergeImportPlan);
  return plan as MergeImportPlan;
}

function mergedIdSet(
  local: CultiviumBackupEnvelope,
  plan: MergeImportPlan,
  key: (typeof BACKUP_COLLECTION_KEYS)[number],
): Set<string> {
  return new Set([...local[key].map((item) => item.id), ...plan[key].map((item) => item.id)]);
}

export function assertMergeImportPlanIntegrity(
  _incoming: CultiviumBackupEnvelope,
  local: CultiviumBackupEnvelope,
  plan: MergeImportPlan,
): void {
  const nutrientIds = mergedIdSet(local, plan, "nutrients");
  const fertilizerIds = mergedIdSet(local, plan, "fertilizers");
  const programIds = mergedIdSet(local, plan, "nutritionPrograms");
  const weekIds = mergedIdSet(local, plan, "weeks");
  const recipeIds = mergedIdSet(local, plan, "recipes");
  const snapshotIds = mergedIdSet(local, plan, "dosageSnapshots");

  const localFertilizerNameKeys = new Map<string, string>();
  for (const fertilizer of local.fertilizers) {
    localFertilizerNameKeys.set(normalizeFertilizerNameForComparison(fertilizer.name), fertilizer.id);
  }
  for (const fertilizer of plan.fertilizers) {
    const nameKey = normalizeFertilizerNameForComparison(fertilizer.name);
    const existingId = localFertilizerNameKeys.get(nameKey);
    if (existingId !== undefined && existingId !== fertilizer.id) {
      mergePlanInvalid(
        `Cannot import fertilizer "${fertilizer.name}" because another fertilizer with the same name already exists locally.`,
      );
    }
    localFertilizerNameKeys.set(nameKey, fertilizer.id);
  }

  const compositionPairs = new Set<string>();
  for (const composition of local.fertilizerCompositions) {
    compositionPairs.add(`${composition.fertilizerId}:${composition.nutrientId}`);
  }
  for (const composition of plan.fertilizerCompositions) {
    if (!fertilizerIds.has(composition.fertilizerId) || !nutrientIds.has(composition.nutrientId)) {
      mergePlanInvalid("Import would add fertilizer composition referencing missing fertilizer or nutrient.");
    }
    const pair = `${composition.fertilizerId}:${composition.nutrientId}`;
    if (compositionPairs.has(pair)) {
      mergePlanInvalid(
        "Import would add fertilizer composition that duplicates an existing fertilizer and nutrient pair.",
      );
    }
    compositionPairs.add(pair);
  }

  for (const price of plan.fertilizerPrices) {
    if (!fertilizerIds.has(price.fertilizerId)) {
      mergePlanInvalid("Import would add fertilizer price referencing missing fertilizer.");
    }
  }

  const weekSortOrders = new Map<string, Set<number>>();
  for (const week of local.weeks) {
    const orders = weekSortOrders.get(week.nutritionProgramId) ?? new Set<number>();
    orders.add(week.sortOrder);
    weekSortOrders.set(week.nutritionProgramId, orders);
  }
  for (const week of plan.weeks) {
    if (!programIds.has(week.nutritionProgramId)) {
      mergePlanInvalid("Import would add week referencing missing nutrition program.");
    }
    const orders = weekSortOrders.get(week.nutritionProgramId) ?? new Set<number>();
    if (orders.has(week.sortOrder)) {
      mergePlanInvalid("Import would add week with duplicate sort order within the same program.");
    }
    orders.add(week.sortOrder);
    weekSortOrders.set(week.nutritionProgramId, orders);
  }

  const recipesByWeek = new Set<string>();
  for (const recipe of local.recipes) {
    recipesByWeek.add(recipe.weekId);
  }
  for (const recipe of plan.recipes) {
    if (!weekIds.has(recipe.weekId)) {
      mergePlanInvalid("Import would add recipe referencing missing week.");
    }
    if (recipesByWeek.has(recipe.weekId)) {
      mergePlanInvalid("Import would add recipe for a week that already has a recipe locally.");
    }
    recipesByWeek.add(recipe.weekId);
  }

  const weekById = new Map<string, BackupWeekRecord>([
    ...local.weeks.map((week) => [week.id, week] as const),
    ...plan.weeks.map((week) => [week.id, week] as const),
  ]);
  const programById = new Map([
    ...local.nutritionPrograms.map((program) => [program.id, program] as const),
    ...plan.nutritionPrograms.map((program) => [program.id, program] as const),
  ]);
  const recipeToProgram = new Map<string, CultiviumBackupEnvelope["nutritionPrograms"][number]>();
  for (const recipe of [...local.recipes, ...plan.recipes]) {
    const week = weekById.get(recipe.weekId);
    if (week === undefined) {
      continue;
    }
    const program = programById.get(week.nutritionProgramId);
    if (program !== undefined) {
      recipeToProgram.set(recipe.id, program);
    }
  }

  for (const dosage of plan.dosages) {
    if (!recipeIds.has(dosage.recipeId) || !fertilizerIds.has(dosage.fertilizerId)) {
      mergePlanInvalid("Import would add dosage referencing missing recipe or fertilizer.");
    }
    if (!snapshotIds.has(dosage.activeSnapshotId)) {
      mergePlanInvalid("Import would add dosage referencing missing active snapshot.");
    }
    const program = recipeToProgram.get(dosage.recipeId);
    if (program === undefined) {
      mergePlanInvalid("Import would add dosage for recipe without resolvable program.");
    } else if (
      dosage.referenceVolume !== program.referenceVolume ||
      dosage.referenceVolumeUnit !== program.referenceVolumeUnit
    ) {
      mergePlanInvalid("Import would add dosage whose reference volume does not match parent program.");
    }
  }

  for (const snapshot of plan.dosageSnapshots) {
    if (!fertilizerIds.has(snapshot.fertilizerId)) {
      mergePlanInvalid("Import would add dosage snapshot referencing missing fertilizer.");
    }
    for (const entry of snapshot.compositionEntries) {
      if (!nutrientIds.has(entry.nutrientId)) {
        mergePlanInvalid("Import would add dosage snapshot composition entry referencing missing nutrient.");
      }
    }
  }
}