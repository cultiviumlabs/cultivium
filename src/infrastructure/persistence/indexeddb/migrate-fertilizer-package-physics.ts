import { DOSAGE_SNAPSHOT_STORE, FERTILIZER_STORE } from "./db-schema";
import { idbRequest, idbTransactionDone } from "./idb-promises";
import {
  isCompletePersistedPackage,
  type PersistedFertilizerRecord,
  toFertilizer,
  toPersistedFertilizerRecord,
} from "./fertilizer-record";
import type { DosageSnapshot } from "../../../domain/dosage-snapshots/dosage-snapshot";
import { isFertilizerPhysicalState } from "../../../domain/fertilizers/fertilizer-physical-state";

export type FertilizerPackagePhysicsMigrationReport = {
  readonly fertilizersNeedingRegistration: readonly string[];
};

export async function migrateFertilizerPackagePhysicsIfNeeded(
  db: IDBDatabase,
): Promise<FertilizerPackagePhysicsMigrationReport | undefined> {
  if (!db.objectStoreNames.contains(FERTILIZER_STORE)) {
    return undefined;
  }

  const fertilizerRows = (await idbRequest(
    db.transaction(FERTILIZER_STORE, "readonly").objectStore(FERTILIZER_STORE).getAll(),
  )) as PersistedFertilizerRecord[];

  const needsLegacyTransform = fertilizerRows.some(
    (row) => row.densityValue !== undefined || row.densityUnit !== undefined,
  );
  const needsStatus = fertilizerRows.some((row) => row.physicalPropertiesStatus === undefined);

  if (!needsLegacyTransform && !needsStatus) {
    return undefined;
  }

  const needsRegistration: string[] = [];
  const fertilizerById = new Map<string, ReturnType<typeof toFertilizer>>();

  for (const row of fertilizerRows) {
    const next = toFertilizer(row);
    fertilizerById.set(next.id, next);
    if (next.physicalPropertiesStatus === "NEEDS_REGISTRATION") {
      needsRegistration.push(next.name);
    }
    const persisted = toPersistedFertilizerRecord(next);
    const tx = db.transaction(FERTILIZER_STORE, "readwrite");
    await idbRequest(tx.objectStore(FERTILIZER_STORE).put(persisted));
    await idbTransactionDone(tx);
  }

  if (db.objectStoreNames.contains(DOSAGE_SNAPSHOT_STORE)) {
    const snapshots = (await idbRequest(
      db.transaction(DOSAGE_SNAPSHOT_STORE, "readonly").objectStore(DOSAGE_SNAPSHOT_STORE).getAll(),
    )) as (DosageSnapshot & { densityValue?: number; densityUnit?: string })[];

    for (const snapshot of snapshots) {
      const hasLegacyDensity =
        snapshot.densityValue !== undefined || snapshot.densityUnit !== undefined;
      const fertilizer = fertilizerById.get(snapshot.fertilizerId);
      const physicalState =
        snapshot.physicalState !== undefined && isFertilizerPhysicalState(snapshot.physicalState)
          ? snapshot.physicalState
          : (fertilizer?.physicalState ?? "SOLID");

      const hasPackage =
        snapshot.packageQuantityValue !== undefined &&
        snapshot.packageQuantityUnit !== undefined &&
        snapshot.netWeightGrams !== undefined;

      const copyFromFertilizer =
        !hasPackage &&
        fertilizer !== undefined &&
        fertilizer.physicalPropertiesStatus === "COMPLETE" &&
        isCompletePersistedPackage({
          physicalState: fertilizer.physicalState,
          packageQuantityValue: fertilizer.packageQuantityValue,
          packageQuantityUnit: fertilizer.packageQuantityUnit,
          netWeightGrams: fertilizer.netWeightGrams,
        });

      if (!hasLegacyDensity && hasPackage && snapshot.physicalState !== undefined) {
        continue;
      }

      const nextSnapshot = {
        ...snapshot,
        physicalState,
        ...(hasPackage
          ? {
              packageQuantityValue: snapshot.packageQuantityValue,
              packageQuantityUnit: snapshot.packageQuantityUnit,
              netWeightGrams: snapshot.netWeightGrams,
            }
          : copyFromFertilizer
            ? {
                packageQuantityValue: fertilizer!.packageQuantityValue,
                packageQuantityUnit: fertilizer!.packageQuantityUnit,
                netWeightGrams: fertilizer!.netWeightGrams,
              }
            : {}),
      } as DosageSnapshot & { densityValue?: number; densityUnit?: string };

      delete nextSnapshot.densityValue;
      delete nextSnapshot.densityUnit;

      const tx = db.transaction(DOSAGE_SNAPSHOT_STORE, "readwrite");
      await idbRequest(tx.objectStore(DOSAGE_SNAPSHOT_STORE).put(nextSnapshot));
      await idbTransactionDone(tx);
    }
  }

  return { fertilizersNeedingRegistration: needsRegistration };
}