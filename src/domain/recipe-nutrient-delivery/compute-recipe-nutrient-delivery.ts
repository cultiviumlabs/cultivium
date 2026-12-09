import type { DosageSnapshot } from "../dosage-snapshots/dosage-snapshot";
import type { SnapshotCompositionEntry } from "../dosage-snapshots/snapshot-composition-entry";
import { resolveDensityGramsPerLiter } from "../fertilizer-compositions/density-grams-per-liter";
import { isMassMassBase } from "../fertilizer-compositions/concentration-base";
import type { ConcentrationBase } from "../fertilizer-compositions/concentration-base";
import type { QuantityUnit } from "../dosage-units/quantity-unit";
import type { FertilizerPackageQuantityUnit } from "../fertilizers/fertilizer-package-quantity-unit";
import type { FertilizerPhysicalState } from "../fertilizers/fertilizer-physical-state";
import { normalizeDosageQuantityPerLiter } from "../nutrition-programs/dosage-normalization";
import type {
  RecipeNutrientDelivery,
  RecipeNutrientDeliveryResult,
} from "./nutrient-delivery-types";

export type DosageNutrientDeliveryInput = {
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
  readonly compositionEntries: readonly SnapshotCompositionEntry[];
  readonly physicalState: FertilizerPhysicalState;
  readonly packageQuantityValue: number;
  readonly packageQuantityUnit: FertilizerPackageQuantityUnit;
  readonly netWeightGrams: number;
};

function gramsNutrientPerLiterProduct(
  value: number,
  base: ConcentrationBase,
): number | undefined {
  switch (base) {
    case "G_PER_L":
      return value;
    case "MG_PER_L":
      return value / 1000;
    case "PERCENT_MASS_VOLUME":
      return value * 10;
    default:
      return undefined;
  }
}

function productGramsPerLiterSolution(
  quantity: number,
  quantityUnit: QuantityUnit,
  referenceVolume: number,
  densityGramsPerLiter: number | undefined,
): number | "unavailable" {
  const rate = normalizeDosageQuantityPerLiter(quantity, quantityUnit, referenceVolume, "L");
  if (quantityUnit === "G") {
    return rate.amountPerLiter;
  }
  if (densityGramsPerLiter === undefined) {
    return "unavailable";
  }
  return rate.amountPerLiter * (densityGramsPerLiter / 1000);
}

function compositionEntryMgForBatch(
  entry: SnapshotCompositionEntry,
  quantity: number,
  quantityUnit: QuantityUnit,
  referenceVolume: number,
  densityGramsPerLiter: number | undefined,
): number | "unavailable" {
  if (quantity === 0) {
    return 0;
  }

  const productRate = productGramsPerLiterSolution(
    quantity,
    quantityUnit,
    referenceVolume,
    densityGramsPerLiter,
  );
  if (productRate === "unavailable") {
    return "unavailable";
  }

  if (isMassMassBase(entry.normalizedBase)) {
    const mgPerLiterSolution = productRate * (entry.normalizedValue / 100) * 1000;
    return mgPerLiterSolution * referenceVolume;
  }

  const gramsNutrientPerLiter = gramsNutrientPerLiterProduct(
    entry.normalizedValue,
    entry.normalizedBase,
  );
  if (gramsNutrientPerLiter === undefined) {
    return "unavailable";
  }

  if (densityGramsPerLiter === undefined) {
    return "unavailable";
  }

  const litersProductPerLiterSolution = productRate / densityGramsPerLiter;
  const mgPerLiterSolution = litersProductPerLiterSolution * gramsNutrientPerLiter * 1000;
  return mgPerLiterSolution * referenceVolume;
}

export function dosageSnapshotToDeliveryInput(
  dosage: { readonly quantity: number; readonly quantityUnit: QuantityUnit },
  snapshot: DosageSnapshot,
): DosageNutrientDeliveryInput | undefined {
  const {
    packageQuantityValue,
    packageQuantityUnit,
    netWeightGrams,
  } = snapshot;
  if (
    packageQuantityValue === undefined ||
    packageQuantityUnit === undefined ||
    netWeightGrams === undefined
  ) {
    return undefined;
  }
  return {
    quantity: dosage.quantity,
    quantityUnit: dosage.quantityUnit,
    compositionEntries: snapshot.compositionEntries,
    physicalState: snapshot.physicalState,
    packageQuantityValue,
    packageQuantityUnit,
    netWeightGrams,
  };
}

export function computeDosageNutrientDeliveries(
  referenceVolume: number,
  input: DosageNutrientDeliveryInput,
): { readonly amounts: Map<string, number>; readonly blocked: Set<string> } {
  const densityGramsPerLiter = resolveDensityGramsPerLiter({
    physicalState: input.physicalState,
    physicalPropertiesStatus: "COMPLETE",
    packageQuantityValue: input.packageQuantityValue,
    packageQuantityUnit: input.packageQuantityUnit,
    netWeightGrams: input.netWeightGrams,
  });
  const amounts = new Map<string, number>();
  const blocked = new Set<string>();

  for (const entry of input.compositionEntries) {
    const mg = compositionEntryMgForBatch(
      entry,
      input.quantity,
      input.quantityUnit,
      referenceVolume,
      densityGramsPerLiter,
    );
    if (mg === "unavailable") {
      blocked.add(entry.nutrientId);
      continue;
    }
    amounts.set(entry.nutrientId, (amounts.get(entry.nutrientId) ?? 0) + mg);
  }

  return { amounts, blocked };
}

export function aggregateRecipeNutrientDeliveries(
  referenceVolume: number,
  dosages: readonly DosageNutrientDeliveryInput[],
): RecipeNutrientDeliveryResult {
  const totals = new Map<string, number>();
  const blockedNutrients = new Set<string>();

  for (const dosage of dosages) {
    const { amounts, blocked } = computeDosageNutrientDeliveries(referenceVolume, dosage);
    for (const nutrientId of blocked) {
      blockedNutrients.add(nutrientId);
    }
    for (const [nutrientId, mg] of amounts) {
      totals.set(nutrientId, (totals.get(nutrientId) ?? 0) + mg);
    }
  }

  const unavailableNutrientIds: string[] = [];
  const deliveries: RecipeNutrientDelivery[] = [];

  for (const [nutrientId, amountMg] of totals) {
    if (blockedNutrients.has(nutrientId) && amountMg === 0) {
      unavailableNutrientIds.push(nutrientId);
      continue;
    }
    if (blockedNutrients.has(nutrientId) && amountMg > 0) {
      deliveries.push({ nutrientId, amountMg });
      continue;
    }
    deliveries.push({ nutrientId, amountMg });
  }

  for (const nutrientId of blockedNutrients) {
    if (!totals.has(nutrientId)) {
      unavailableNutrientIds.push(nutrientId);
    }
  }

  return {
    deliveries,
    unavailableNutrientIds,
  };
}