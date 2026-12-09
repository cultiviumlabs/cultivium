import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { FertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import {
  normalizeFertilizerNameForComparison,
  type Fertilizer,
} from "../../domain/fertilizers/fertilizer";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import type { BackupDosageRecord, CultiviumBackupEnvelope } from "./backup-envelope";

function latestSnapshotByFertilizerId(
  snapshots: readonly DosageSnapshot[],
): ReadonlyMap<string, DosageSnapshot> {
  const map = new Map<string, DosageSnapshot>();
  for (const snapshot of snapshots) {
    const existing = map.get(snapshot.fertilizerId);
    if (existing === undefined || snapshot.createdAt > existing.createdAt) {
      map.set(snapshot.fertilizerId, snapshot);
    }
  }
  return map;
}

function collectReferencedFertilizerIds(envelope: CultiviumBackupEnvelope): Set<string> {
  const ids = new Set<string>();
  for (const composition of envelope.fertilizerCompositions) {
    ids.add(composition.fertilizerId);
  }
  for (const price of envelope.fertilizerPrices) {
    ids.add(price.fertilizerId);
  }
  for (const dosage of envelope.dosages) {
    ids.add(dosage.fertilizerId);
  }
  for (const snapshot of envelope.dosageSnapshots) {
    ids.add(snapshot.fertilizerId);
  }
  return ids;
}

function fertilizerFromSnapshot(snapshot: DosageSnapshot): Fertilizer {
  const hasFullPackage =
    snapshot.packageQuantityValue !== undefined &&
    snapshot.packageQuantityUnit !== undefined &&
    snapshot.netWeightGrams !== undefined;
  return {
    id: snapshot.fertilizerId,
    name: snapshot.fertilizerName,
    physicalState: snapshot.physicalState,
    physicalPropertiesStatus: hasFullPackage ? "COMPLETE" : "NEEDS_REGISTRATION",
    ...(hasFullPackage
      ? {
          packageQuantityValue: snapshot.packageQuantityValue,
          packageQuantityUnit: snapshot.packageQuantityUnit,
          netWeightGrams: snapshot.netWeightGrams,
        }
      : {}),
    isArchived: true,
    createdAt: snapshot.createdAt,
    updatedAt: snapshot.createdAt,
  };
}

function resolveFertilizerId(
  fertilizerId: string,
  idRemap: ReadonlyMap<string, string>,
): string {
  let resolved = fertilizerId;
  const seen = new Set<string>();
  while (idRemap.has(resolved)) {
    if (seen.has(resolved)) {
      break;
    }
    seen.add(resolved);
    resolved = idRemap.get(resolved)!;
  }
  return resolved;
}

function applyFertilizerIdRemap(
  envelope: CultiviumBackupEnvelope,
  idRemap: ReadonlyMap<string, string>,
  fertilizerById: ReadonlyMap<string, Fertilizer>,
): CultiviumBackupEnvelope {
  if (idRemap.size === 0) {
    return envelope;
  }

  const remapComposition = (composition: FertilizerComposition): FertilizerComposition => {
    const fertilizerId = resolveFertilizerId(composition.fertilizerId, idRemap);
    return fertilizerId === composition.fertilizerId ? composition : { ...composition, fertilizerId };
  };

  const remapPrice = (price: FertilizerPrice): FertilizerPrice => {
    const fertilizerId = resolveFertilizerId(price.fertilizerId, idRemap);
    return fertilizerId === price.fertilizerId ? price : { ...price, fertilizerId };
  };

  const remapDosage = (dosage: BackupDosageRecord): BackupDosageRecord => {
    const fertilizerId = resolveFertilizerId(dosage.fertilizerId, idRemap);
    return fertilizerId === dosage.fertilizerId ? dosage : { ...dosage, fertilizerId };
  };

  const remapSnapshot = (snapshot: DosageSnapshot): DosageSnapshot => {
    const fertilizerId = resolveFertilizerId(snapshot.fertilizerId, idRemap);
    if (fertilizerId === snapshot.fertilizerId) {
      return snapshot;
    }
    const fertilizer = fertilizerById.get(fertilizerId);
    return {
      ...snapshot,
      fertilizerId,
      fertilizerName: fertilizer?.name ?? snapshot.fertilizerName,
    };
  };

  const compositions: FertilizerComposition[] = [];
  const compositionPairs = new Set<string>();
  for (const composition of envelope.fertilizerCompositions.map(remapComposition)) {
    const pair = `${composition.fertilizerId}:${composition.nutrientId}`;
    if (compositionPairs.has(pair)) {
      continue;
    }
    compositionPairs.add(pair);
    compositions.push(composition);
  }

  return {
    ...envelope,
    fertilizerCompositions: compositions,
    fertilizerPrices: envelope.fertilizerPrices.map(remapPrice),
    dosages: envelope.dosages.map(remapDosage),
    dosageSnapshots: envelope.dosageSnapshots.map(remapSnapshot),
  };
}

/**
 * Restores fertilizer rows dropped from a backup while dosage snapshots (or other
 * references) still point at them — typically after a fertilizer was deleted locally
 * but historical snapshots were kept.
 */
export function repairMissingFertilizersFromSnapshots(
  envelope: CultiviumBackupEnvelope,
): CultiviumBackupEnvelope {
  const fertilizers = [...envelope.fertilizers];
  const fertilizerById = new Map(fertilizers.map((fertilizer) => [fertilizer.id, fertilizer]));
  const nameToFertilizer = new Map<string, Fertilizer>();
  for (const fertilizer of fertilizers) {
    nameToFertilizer.set(normalizeFertilizerNameForComparison(fertilizer.name), fertilizer);
  }

  const presentIds = new Set(fertilizers.map((fertilizer) => fertilizer.id));
  const snapshotsByFertilizer = latestSnapshotByFertilizerId(envelope.dosageSnapshots);
  const idRemap = new Map<string, string>();
  const synthesized: Fertilizer[] = [];

  for (const fertilizerId of collectReferencedFertilizerIds(envelope)) {
    if (presentIds.has(fertilizerId)) {
      continue;
    }
    const snapshot = snapshotsByFertilizer.get(fertilizerId);
    if (snapshot === undefined) {
      continue;
    }

    const nameKey = normalizeFertilizerNameForComparison(snapshot.fertilizerName);
    const existingByName = nameToFertilizer.get(nameKey);
    if (existingByName !== undefined) {
      idRemap.set(fertilizerId, existingByName.id);
      continue;
    }

    const restored = fertilizerFromSnapshot(snapshot);
    synthesized.push(restored);
    fertilizerById.set(restored.id, restored);
    nameToFertilizer.set(nameKey, restored);
    presentIds.add(fertilizerId);
  }

  const withFertilizers =
    synthesized.length === 0
      ? envelope
      : { ...envelope, fertilizers: [...envelope.fertilizers, ...synthesized] };

  return applyFertilizerIdRemap(withFertilizers, idRemap, fertilizerById);
}