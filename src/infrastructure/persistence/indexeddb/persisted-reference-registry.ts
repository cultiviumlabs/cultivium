import type { FertilizerComposition } from "../../../domain/fertilizer-compositions/fertilizer-composition";
import type { FertilizerPrice } from "../../../domain/fertilizer-prices/fertilizer-price";
import type { DosageSnapshot } from "../../../domain/dosage-snapshots/dosage-snapshot";
import type { Dosage } from "../../../domain/nutrition-programs/dosage";

export class PersistedReferenceRegistry {
  private readonly nutrientRefCounts = new Map<string, number>();
  private readonly fertilizerCompositionCounts = new Map<string, number>();
  private readonly fertilizerDosageCounts = new Map<string, number>();
  private readonly fertilizerSnapshotCounts = new Map<string, number>();
  private readonly fertilizerPriceCounts = new Map<string, number>();

  clear(): void {
    this.nutrientRefCounts.clear();
    this.fertilizerCompositionCounts.clear();
    this.fertilizerDosageCounts.clear();
    this.fertilizerSnapshotCounts.clear();
    this.fertilizerPriceCounts.clear();
  }

  trackComposition(composition: FertilizerComposition): void {
    this.increment(this.nutrientRefCounts, composition.nutrientId);
    this.increment(this.fertilizerCompositionCounts, composition.fertilizerId);
  }

  untrackComposition(composition: FertilizerComposition): void {
    this.decrement(this.nutrientRefCounts, composition.nutrientId);
    this.decrement(this.fertilizerCompositionCounts, composition.fertilizerId);
  }

  trackDosage(dosage: Dosage): void {
    this.increment(this.fertilizerDosageCounts, dosage.fertilizerId);
  }

  trackSnapshot(snapshot: DosageSnapshot): void {
    this.increment(this.fertilizerSnapshotCounts, snapshot.fertilizerId);
    for (const entry of snapshot.compositionEntries) {
      this.increment(this.nutrientRefCounts, entry.nutrientId);
    }
  }

  untrackSnapshot(snapshot: DosageSnapshot): void {
    this.decrement(this.fertilizerSnapshotCounts, snapshot.fertilizerId);
    for (const entry of snapshot.compositionEntries) {
      this.decrement(this.nutrientRefCounts, entry.nutrientId);
    }
  }

  trackPrice(price: FertilizerPrice): void {
    this.increment(this.fertilizerPriceCounts, price.fertilizerId);
  }

  untrackPrice(price: FertilizerPrice): void {
    this.decrement(this.fertilizerPriceCounts, price.fertilizerId);
  }

  untrackDosage(dosage: Dosage): void {
    this.decrement(this.fertilizerDosageCounts, dosage.fertilizerId);
  }

  isNutrientReferenced(nutrientId: string): boolean {
    return (this.nutrientRefCounts.get(nutrientId) ?? 0) > 0;
  }

  isFertilizerReferenced(fertilizerId: string): boolean {
    return (
      (this.fertilizerCompositionCounts.get(fertilizerId) ?? 0) > 0 ||
      (this.fertilizerDosageCounts.get(fertilizerId) ?? 0) > 0 ||
      (this.fertilizerSnapshotCounts.get(fertilizerId) ?? 0) > 0 ||
      (this.fertilizerPriceCounts.get(fertilizerId) ?? 0) > 0
    );
  }

  private increment(map: Map<string, number>, key: string): void {
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  private decrement(map: Map<string, number>, key: string): void {
    const next = (map.get(key) ?? 0) - 1;
    if (next <= 0) {
      map.delete(key);
      return;
    }
    map.set(key, next);
  }
}