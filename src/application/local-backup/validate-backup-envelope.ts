import {
  assertValidDosageSnapshotRecord,
  type DosageSnapshot,
} from "../../domain/dosage-snapshots/dosage-snapshot";
import type { ApplicationCapture } from "../../domain/dosage-snapshots/application-capture";
import type { PriceCapture } from "../../domain/dosage-snapshots/price-capture";
import type { SnapshotCompositionEntry } from "../../domain/dosage-snapshots/snapshot-composition-entry";
import { isSnapshotOrigin } from "../../domain/dosage-snapshots/snapshot-origin";
import { assertValidFertilizerCompositionRecord } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { assertValidFertilizerPriceRecord } from "../../domain/fertilizer-prices/fertilizer-price";
import {
  assertNonNegativeInteger,
  assertAqueousSolutionPh,
  FertilizerAqueousSolutionErrorCode,
} from "../../domain/fertilizers/fertilizer-aqueous-solution-properties";
import {
  assertValidFertilizerRecord,
  rehydrateFertilizer,
  type Fertilizer,
} from "../../domain/fertilizers/fertilizer";
import { isFertilizerPhysicalState } from "../../domain/fertilizers/fertilizer-physical-state";
import { isFertilizerPackageQuantityUnit } from "../../domain/fertilizers/fertilizer-package-quantity-unit";
import { isFertilizerPhysicalPropertiesStatus } from "../../domain/fertilizers/fertilizer-physical-properties-status";
import { assertValidNutrientRecord } from "../../domain/nutrients/nutrient";
import { assertValidDosageRecord } from "../../domain/nutrition-programs/dosage";
import {
  assertValidFertilizerDisplayOrderIds,
  sanitizeFertilizerDisplayOrderIdsForCatalog,
} from "../../domain/nutrition-programs/fertilizer-display-order";
import { assertValidNutritionProgramRecord } from "../../domain/nutrition-programs/nutrition-program";
import { assertValidRecipeRecord } from "../../domain/nutrition-programs/recipe";
import { assertValidWeekRecord } from "../../domain/nutrition-programs/week";
import { normalizeCurrencyCode } from "../../domain/fertilizer-prices/currency-code";
import { isCivilDateString } from "../../domain/fertilizer-prices/civil-date";
import { isPackageContentUnit } from "../../domain/fertilizer-prices/package-content-unit";
import { isChemicalForm } from "../../domain/fertilizer-compositions/chemical-form";
import { isConcentrationBase } from "../../domain/fertilizer-compositions/concentration-base";
import { normalizeFertilizerNameForComparison } from "../../domain/fertilizers/fertilizer";
import { isNutrientCategory } from "../../domain/nutrients/category";
import { isQuantityUnit } from "../../domain/dosage-units/quantity-unit";
import { isReferenceVolumeUnit } from "../../domain/dosage-units/reference-volume-unit";
import { isUuidV4 } from "../../domain/shared/uuid";
import { ApplicationError } from "../shared/application-error";
import {
  BACKUP_COLLECTION_KEYS,
  type BackupDosageRecord,
  type BackupWeekRecord,
  type CultiviumBackupEnvelope,
} from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { assertBackupRootShape, parseBackupJsonText } from "./parse-backup-json";
import { repairMissingFertilizersFromSnapshots } from "./repair-backup-missing-fertilizers";

function invalid(message: string): never {
  throw new ApplicationError(LocalBackupApplicationErrorCode.INVALID_ENVELOPE, message);
}

function assertPlainObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    invalid(`${path} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function assertExactKeys(record: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      invalid(`${path} contains unknown property "${key}".`);
    }
  }
}

function assertAllowedKeys(record: Record<string, unknown>, allowed: readonly string[], path: string): void {
  assertExactKeys(record, allowed, path);
}

function assertString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    invalid(`${path} must be a non-empty string.`);
  }
  return value;
}

function assertOptionalString(value: unknown, path: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    invalid(`${path} must be a string or null.`);
  }
  return value.length === 0 ? undefined : value;
}

function assertFiniteNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    invalid(`${path} must be a finite number.`);
  }
  return value;
}

function assertInteger(value: unknown, path: string): number {
  const numberValue = assertFiniteNumber(value, path);
  if (!Number.isInteger(numberValue)) {
    invalid(`${path} must be an integer.`);
  }
  return numberValue;
}

function assertBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    invalid(`${path} must be a boolean.`);
  }
  return value;
}

function assertUuid(value: unknown, path: string): string {
  const id = assertString(value, path);
  if (!isUuidV4(id)) {
    invalid(`${path} must be a version 4 UUID.`);
  }
  return id.toLowerCase();
}

function assertUniqueIds(items: ReadonlyArray<{ readonly id: string }>, collection: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) {
      invalid(`Duplicate id "${item.id}" in ${collection}.`);
    }
    seen.add(item.id);
  }
}

function parseNutrients(raw: unknown[]): CultiviumBackupEnvelope["nutrients"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `nutrients[${index}]`);
    assertExactKeys(record, [
      "id",
      "name",
      "symbol",
      "category",
      "atomicMass",
      "description",
      "isArchived",
      "createdAt",
      "updatedAt",
    ], `nutrients[${index}]`);
    const category = record.category;
    if (!isNutrientCategory(category)) {
      invalid(`nutrients[${index}].category is invalid.`);
    }
    const atomicMass = assertFiniteNumber(record.atomicMass, `nutrients[${index}].atomicMass`);
    if (atomicMass <= 0) {
      invalid(`nutrients[${index}].atomicMass must be positive.`);
    }
    return {
      id: assertUuid(record.id, `nutrients[${index}].id`),
      name: assertString(record.name, `nutrients[${index}].name`),
      symbol: assertString(record.symbol, `nutrients[${index}].symbol`),
      category,
      atomicMass,
      description: assertOptionalString(record.description, `nutrients[${index}].description`),
      isArchived: assertBoolean(record.isArchived, `nutrients[${index}].isArchived`),
      createdAt: assertString(record.createdAt, `nutrients[${index}].createdAt`),
      updatedAt: assertString(record.updatedAt, `nutrients[${index}].updatedAt`),
    };
  });
}

const FERTILIZER_BACKUP_KEYS = [
  "id",
  "name",
  "description",
  "physicalState",
  "physicalPropertiesStatus",
  "packageQuantityValue",
  "packageQuantityUnit",
  "netWeightGrams",
  "isArchived",
  "createdAt",
  "updatedAt",
  "densityValue",
  "densityUnit",
  "waterSolubilityGramsPerLiterAt20C",
  "aqueousSolutionPhOnePercent",
  "aqueousSolutionConductivityMicrosiemensPerCm",
] as const;

function parseFertilizerAqueousSolutionBackupFields(
  record: Record<string, unknown>,
  path: string,
  physicalState: Fertilizer["physicalState"],
): Pick<
  Fertilizer,
  | "waterSolubilityGramsPerLiterAt20C"
  | "aqueousSolutionPhOnePercent"
  | "aqueousSolutionConductivityMicrosiemensPerCm"
> {
  const solubilityRaw = record.waterSolubilityGramsPerLiterAt20C;
  const phRaw = record.aqueousSolutionPhOnePercent;
  const conductivityRaw = record.aqueousSolutionConductivityMicrosiemensPerCm;

  let waterSolubilityGramsPerLiterAt20C: number | undefined;
  if (solubilityRaw !== undefined && solubilityRaw !== null) {
    waterSolubilityGramsPerLiterAt20C = assertInteger(
      solubilityRaw,
      `${path}.waterSolubilityGramsPerLiterAt20C`,
    );
    try {
      assertNonNegativeInteger(
        waterSolubilityGramsPerLiterAt20C,
        FertilizerAqueousSolutionErrorCode.WATER_SOLUBILITY_INVALID,
        "Water solubility must be a whole number of grams per liter at 20 °C.",
      );
    } catch (error) {
      invalid(
        error instanceof Error ? error.message : `${path}.waterSolubilityGramsPerLiterAt20C is invalid.`,
      );
    }
  }

  let aqueousSolutionPhOnePercent: number | undefined;
  if (phRaw !== undefined && phRaw !== null) {
    aqueousSolutionPhOnePercent = assertFiniteNumber(
      phRaw,
      `${path}.aqueousSolutionPhOnePercent`,
    );
    try {
      assertAqueousSolutionPh(aqueousSolutionPhOnePercent);
    } catch (error) {
      invalid(
        error instanceof Error ? error.message : `${path}.aqueousSolutionPhOnePercent is invalid.`,
      );
    }
  }

  let aqueousSolutionConductivityMicrosiemensPerCm: number | undefined;
  if (conductivityRaw !== undefined && conductivityRaw !== null) {
    aqueousSolutionConductivityMicrosiemensPerCm = assertInteger(
      conductivityRaw,
      `${path}.aqueousSolutionConductivityMicrosiemensPerCm`,
    );
    try {
      assertNonNegativeInteger(
        aqueousSolutionConductivityMicrosiemensPerCm,
        FertilizerAqueousSolutionErrorCode.AQUEOUS_SOLUTION_CONDUCTIVITY_INVALID,
        "Electrical conductivity must be a whole number of microsiemens per centimeter.",
      );
    } catch (error) {
      invalid(
        error instanceof Error
          ? error.message
          : `${path}.aqueousSolutionConductivityMicrosiemensPerCm is invalid.`,
      );
    }
  }

  if (physicalState === "LIQUID" && waterSolubilityGramsPerLiterAt20C !== undefined) {
    invalid(`${path} cannot include water solubility for a liquid fertilizer.`);
  }

  return {
    ...(waterSolubilityGramsPerLiterAt20C !== undefined
      ? { waterSolubilityGramsPerLiterAt20C }
      : {}),
    ...(aqueousSolutionPhOnePercent !== undefined ? { aqueousSolutionPhOnePercent } : {}),
    ...(aqueousSolutionConductivityMicrosiemensPerCm !== undefined
      ? { aqueousSolutionConductivityMicrosiemensPerCm }
      : {}),
  };
}

function parseFertilizers(raw: unknown[]): CultiviumBackupEnvelope["fertilizers"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `fertilizers[${index}]`);
    assertAllowedKeys(record, FERTILIZER_BACKUP_KEYS, `fertilizers[${index}]`);

    const path = `fertilizers[${index}]`;
    const legacyDensityValue = record.densityValue;
    const legacyDensityUnit = record.densityUnit;
    const hasLegacyDensityValue = legacyDensityValue !== undefined && legacyDensityValue !== null;
    const hasLegacyDensityUnit = legacyDensityUnit !== undefined && legacyDensityUnit !== null;
    if (hasLegacyDensityValue !== hasLegacyDensityUnit) {
      invalid(`${path} legacy density must include both value and unit.`);
    }

    const physicalStateRaw = record.physicalState;
    let physicalState: Fertilizer["physicalState"] =
      physicalStateRaw === undefined
        ? hasLegacyDensityValue
          ? "LIQUID"
          : "SOLID"
        : "SOLID";
    if (physicalStateRaw !== undefined && physicalStateRaw !== null) {
      const physicalStateString = assertString(physicalStateRaw, `${path}.physicalState`);
      if (!isFertilizerPhysicalState(physicalStateString)) {
        invalid(`${path}.physicalState is invalid.`);
      }
      physicalState = physicalStateString;
    }

    const statusRaw = record.physicalPropertiesStatus;
    const packageQuantityValue =
      record.packageQuantityValue === undefined || record.packageQuantityValue === null
        ? undefined
        : assertFiniteNumber(record.packageQuantityValue, `${path}.packageQuantityValue`);
    const packageQuantityUnitRaw = record.packageQuantityUnit;
    let packageQuantityUnit: Fertilizer["packageQuantityUnit"];
    if (packageQuantityUnitRaw !== undefined && packageQuantityUnitRaw !== null) {
      const packageQuantityUnitString = assertString(packageQuantityUnitRaw, `${path}.packageQuantityUnit`);
      if (!isFertilizerPackageQuantityUnit(packageQuantityUnitString)) {
        invalid(`${path}.packageQuantityUnit is invalid.`);
      }
      packageQuantityUnit = packageQuantityUnitString;
    }

    const netWeightGrams =
      record.netWeightGrams === undefined || record.netWeightGrams === null
        ? undefined
        : assertFiniteNumber(record.netWeightGrams, `${path}.netWeightGrams`);

    const hasFullPackage =
      packageQuantityValue !== undefined &&
      packageQuantityUnit !== undefined &&
      netWeightGrams !== undefined &&
      packageQuantityValue > 0 &&
      netWeightGrams > 0;

    let physicalPropertiesStatus =
      typeof statusRaw === "string" && isFertilizerPhysicalPropertiesStatus(statusRaw)
        ? statusRaw
        : hasFullPackage
          ? ("COMPLETE" as const)
          : ("NEEDS_REGISTRATION" as const);

    if (hasLegacyDensityValue && !hasFullPackage) {
      physicalPropertiesStatus = "NEEDS_REGISTRATION";
    }

    if (physicalPropertiesStatus === "COMPLETE" && !hasFullPackage) {
      invalid(`${path} must include package quantity, unit, and net weight when complete.`);
    }

  const aqueousSolutionFields = parseFertilizerAqueousSolutionBackupFields(
    record,
    path,
    physicalState,
  );

    return rehydrateFertilizer({
      id: assertUuid(record.id, `${path}.id`),
      name: assertString(record.name, `${path}.name`),
      ...(assertOptionalString(record.description, `${path}.description`) !== undefined
        ? { description: assertOptionalString(record.description, `${path}.description`) }
        : {}),
      physicalState,
      physicalPropertiesStatus,
      ...(hasFullPackage
        ? {
            packageQuantityValue: packageQuantityValue!,
            packageQuantityUnit: packageQuantityUnit!,
            netWeightGrams: netWeightGrams!,
          }
        : {}),
      ...aqueousSolutionFields,
      isArchived: assertBoolean(record.isArchived, `${path}.isArchived`),
      createdAt: assertString(record.createdAt, `${path}.createdAt`),
      updatedAt: assertString(record.updatedAt, `${path}.updatedAt`),
    });
  });
}

function parseCompositions(raw: unknown[]): CultiviumBackupEnvelope["fertilizerCompositions"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `fertilizerCompositions[${index}]`);
    assertExactKeys(
      record,
      [
        "id",
        "fertilizerId",
        "nutrientId",
        "declaredValue",
        "concentrationBase",
        "chemicalForm",
        "normalizedValue",
        "normalizedBase",
      ],
      `fertilizerCompositions[${index}]`,
    );
    const declaredValue = assertFiniteNumber(record.declaredValue, `fertilizerCompositions[${index}].declaredValue`);
    const normalizedValue = assertFiniteNumber(record.normalizedValue, `fertilizerCompositions[${index}].normalizedValue`);
    if (declaredValue < 0 || normalizedValue < 0) {
      invalid(`fertilizerCompositions[${index}] concentration values must be greater than or equal to zero.`);
    }
    const concentrationBase = assertString(
      record.concentrationBase,
      `fertilizerCompositions[${index}].concentrationBase`,
    );
    const normalizedBase = assertString(
      record.normalizedBase,
      `fertilizerCompositions[${index}].normalizedBase`,
    );
    const chemicalForm = assertString(record.chemicalForm, `fertilizerCompositions[${index}].chemicalForm`);
    if (!isConcentrationBase(concentrationBase) || !isConcentrationBase(normalizedBase)) {
      invalid(`fertilizerCompositions[${index}] concentration base is invalid.`);
    }
    if (!isChemicalForm(chemicalForm)) {
      invalid(`fertilizerCompositions[${index}].chemicalForm is invalid.`);
    }
    return {
      id: assertUuid(record.id, `fertilizerCompositions[${index}].id`),
      fertilizerId: assertUuid(record.fertilizerId, `fertilizerCompositions[${index}].fertilizerId`),
      nutrientId: assertUuid(record.nutrientId, `fertilizerCompositions[${index}].nutrientId`),
      declaredValue,
      concentrationBase,
      chemicalForm,
      normalizedValue,
      normalizedBase,
    };
  });
}

function parsePrices(raw: unknown[]): CultiviumBackupEnvelope["fertilizerPrices"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `fertilizerPrices[${index}]`);
    assertExactKeys(
      record,
      [
        "id",
        "fertilizerId",
        "monetaryAmount",
        "currencyCode",
        "packageContent",
        "packageContentUnit",
        "effectiveDate",
        "store",
        "createdAt",
      ],
      `fertilizerPrices[${index}]`,
    );
    const currencyCode = assertString(record.currencyCode, `fertilizerPrices[${index}].currencyCode`);
    const normalized = normalizeCurrencyCode(currencyCode);
    if (normalized === undefined || normalized !== currencyCode) {
      invalid(`fertilizerPrices[${index}].currencyCode is invalid.`);
    }
    const effectiveDate = assertString(record.effectiveDate, `fertilizerPrices[${index}].effectiveDate`);
    if (!isCivilDateString(effectiveDate)) {
      invalid(`fertilizerPrices[${index}].effectiveDate must be YYYY-MM-DD.`);
    }
    const packageContentUnit = assertString(
      record.packageContentUnit,
      `fertilizerPrices[${index}].packageContentUnit`,
    );
    if (!isPackageContentUnit(packageContentUnit)) {
      invalid(`fertilizerPrices[${index}].packageContentUnit is invalid.`);
    }
    const monetaryAmount = assertFiniteNumber(record.monetaryAmount, `fertilizerPrices[${index}].monetaryAmount`);
    const packageContent = assertFiniteNumber(record.packageContent, `fertilizerPrices[${index}].packageContent`);
    if (monetaryAmount <= 0 || packageContent <= 0) {
      invalid(`fertilizerPrices[${index}] monetary amount and package content must be positive.`);
    }
    const store = assertOptionalString(record.store, `fertilizerPrices[${index}].store`);
    return {
      id: assertUuid(record.id, `fertilizerPrices[${index}].id`),
      fertilizerId: assertUuid(record.fertilizerId, `fertilizerPrices[${index}].fertilizerId`),
      monetaryAmount,
      currencyCode: normalized,
      packageContent,
      packageContentUnit,
      effectiveDate,
      ...(store !== undefined ? { store } : {}),
      createdAt: assertString(record.createdAt, `fertilizerPrices[${index}].createdAt`),
    };
  });
}

function parsePrograms(raw: unknown[]): CultiviumBackupEnvelope["nutritionPrograms"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `nutritionPrograms[${index}]`);
    assertExactKeys(
      record,
      [
        "id",
        "name",
        "description",
        "referenceVolume",
        "referenceVolumeUnit",
        "fertilizerDisplayOrderIds",
        "createdAt",
        "updatedAt",
      ],
      `nutritionPrograms[${index}]`,
    );
    const referenceVolume = assertFiniteNumber(
      record.referenceVolume,
      `nutritionPrograms[${index}].referenceVolume`,
    );
    const referenceVolumeUnit = assertString(
      record.referenceVolumeUnit,
      `nutritionPrograms[${index}].referenceVolumeUnit`,
    );
    if (referenceVolume <= 0 || !isReferenceVolumeUnit(referenceVolumeUnit)) {
      invalid(`nutritionPrograms[${index}] reference volume is invalid.`);
    }

    let fertilizerDisplayOrderIds: string[] | undefined;
    if (record.fertilizerDisplayOrderIds !== undefined) {
      if (!Array.isArray(record.fertilizerDisplayOrderIds)) {
        invalid(`nutritionPrograms[${index}].fertilizerDisplayOrderIds must be an array.`);
      }
      fertilizerDisplayOrderIds = record.fertilizerDisplayOrderIds.map((entry, orderIndex) =>
        assertUuid(entry, `nutritionPrograms[${index}].fertilizerDisplayOrderIds[${orderIndex}]`),
      );
      try {
        assertValidFertilizerDisplayOrderIds(fertilizerDisplayOrderIds);
      } catch {
        invalid(`nutritionPrograms[${index}].fertilizerDisplayOrderIds contains duplicate fertilizer ids.`);
      }
    }

    return {
      id: assertUuid(record.id, `nutritionPrograms[${index}].id`),
      name: assertString(record.name, `nutritionPrograms[${index}].name`),
      description: assertOptionalString(record.description, `nutritionPrograms[${index}].description`),
      referenceVolume,
      referenceVolumeUnit,
      ...(fertilizerDisplayOrderIds !== undefined ? { fertilizerDisplayOrderIds } : {}),
      createdAt: assertString(record.createdAt, `nutritionPrograms[${index}].createdAt`),
      updatedAt: assertString(record.updatedAt, `nutritionPrograms[${index}].updatedAt`),
    };
  });
}

function parseWeeks(raw: unknown[]): BackupWeekRecord[] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `weeks[${index}]`);
    assertExactKeys(record, ["id", "nutritionProgramId", "sortOrder", "label"], `weeks[${index}]`);
    return {
      id: assertUuid(record.id, `weeks[${index}].id`),
      nutritionProgramId: assertUuid(record.nutritionProgramId, `weeks[${index}].nutritionProgramId`),
      sortOrder: assertInteger(record.sortOrder, `weeks[${index}].sortOrder`),
      label: assertString(record.label, `weeks[${index}].label`),
    };
  });
}

function parseRecipes(raw: unknown[]): CultiviumBackupEnvelope["recipes"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `recipes[${index}]`);
    assertExactKeys(record, ["id", "weekId", "nutrientDeliveries"], `recipes[${index}]`);
    const deliveriesRaw = record.nutrientDeliveries;
    if (!Array.isArray(deliveriesRaw)) {
      invalid(`recipes[${index}].nutrientDeliveries must be an array.`);
    }
    const nutrientDeliveries = deliveriesRaw.map((line, lineIndex) => {
      const lineRecord = assertPlainObject(
        line,
        `recipes[${index}].nutrientDeliveries[${lineIndex}]`,
      );
      assertExactKeys(
        lineRecord,
        ["nutrientId", "amountMg"],
        `recipes[${index}].nutrientDeliveries[${lineIndex}]`,
      );
      const amountMg = assertFiniteNumber(
        lineRecord.amountMg,
        `recipes[${index}].nutrientDeliveries[${lineIndex}].amountMg`,
      );
      if (amountMg < 0) {
        invalid(
          `recipes[${index}].nutrientDeliveries[${lineIndex}].amountMg must be non-negative.`,
        );
      }
      return {
        nutrientId: assertUuid(
          lineRecord.nutrientId,
          `recipes[${index}].nutrientDeliveries[${lineIndex}].nutrientId`,
        ),
        amountMg,
      };
    });
    return {
      id: assertUuid(record.id, `recipes[${index}].id`),
      weekId: assertUuid(record.weekId, `recipes[${index}].weekId`),
      nutrientDeliveries,
    };
  });
}

function parseDosages(raw: unknown[]): BackupDosageRecord[] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `dosages[${index}]`);
    assertExactKeys(
      record,
      [
        "id",
        "recipeId",
        "fertilizerId",
        "activeSnapshotId",
        "quantity",
        "quantityUnit",
        "referenceVolume",
        "referenceVolumeUnit",
        "sortOrder",
      ],
      `dosages[${index}]`,
    );
    const quantity = assertFiniteNumber(record.quantity, `dosages[${index}].quantity`);
    const referenceVolume = assertFiniteNumber(record.referenceVolume, `dosages[${index}].referenceVolume`);
    const quantityUnit = assertString(record.quantityUnit, `dosages[${index}].quantityUnit`);
    const referenceVolumeUnit = assertString(
      record.referenceVolumeUnit,
      `dosages[${index}].referenceVolumeUnit`,
    );
    if (quantity < 0) {
      invalid(`dosages[${index}].quantity must be greater than or equal to zero.`);
    }
    if (referenceVolume <= 0) {
      invalid(`dosages[${index}].referenceVolume must be positive.`);
    }
    if (!isQuantityUnit(quantityUnit) || !isReferenceVolumeUnit(referenceVolumeUnit)) {
      invalid(`dosages[${index}] units are invalid.`);
    }
    return {
      id: assertUuid(record.id, `dosages[${index}].id`),
      recipeId: assertUuid(record.recipeId, `dosages[${index}].recipeId`),
      fertilizerId: assertUuid(record.fertilizerId, `dosages[${index}].fertilizerId`),
      activeSnapshotId: assertUuid(record.activeSnapshotId, `dosages[${index}].activeSnapshotId`),
      quantity,
      quantityUnit,
      referenceVolume,
      referenceVolumeUnit,
      sortOrder: assertInteger(record.sortOrder, `dosages[${index}].sortOrder`),
    };
  });
}

const DOSAGE_SNAPSHOT_BACKUP_KEYS = [
  "id",
  "fertilizerId",
  "fertilizerName",
  "compositionEntries",
  "physicalState",
  "packageQuantityValue",
  "packageQuantityUnit",
  "netWeightGrams",
  "priceCapture",
  "snapshotOrigin",
  "applicationCapture",
  "createdAt",
  "densityValue",
  "densityUnit",
] as const;

function parseSnapshots(raw: unknown[]): CultiviumBackupEnvelope["dosageSnapshots"] {
  return raw.map((entry, index) => {
    const record = assertPlainObject(entry, `dosageSnapshots[${index}]`);
    assertAllowedKeys(record, DOSAGE_SNAPSHOT_BACKUP_KEYS, `dosageSnapshots[${index}]`);
    const snapshotOrigin = assertString(record.snapshotOrigin, `dosageSnapshots[${index}].snapshotOrigin`);
    if (!isSnapshotOrigin(snapshotOrigin)) {
      invalid(`dosageSnapshots[${index}].snapshotOrigin is invalid.`);
    }
    const compositionEntries = record.compositionEntries;
    if (!Array.isArray(compositionEntries)) {
      invalid(`dosageSnapshots[${index}].compositionEntries must be an array.`);
    }
    const parsedEntries = compositionEntries.map((item, entryIndex) => {
      const entry = assertPlainObject(item, `dosageSnapshots[${index}].compositionEntries[${entryIndex}]`);
      assertExactKeys(
        entry,
        [
          "nutrientId",
          "declaredValue",
          "concentrationBase",
          "chemicalForm",
          "normalizedValue",
          "normalizedBase",
        ],
        `dosageSnapshots[${index}].compositionEntries[${entryIndex}]`,
      );
      const declaredValue = assertFiniteNumber(
        entry.declaredValue,
        `dosageSnapshots[${index}].compositionEntries[${entryIndex}].declaredValue`,
      );
      const normalizedValue = assertFiniteNumber(
        entry.normalizedValue,
        `dosageSnapshots[${index}].compositionEntries[${entryIndex}].normalizedValue`,
      );
      const entryPath = `dosageSnapshots[${index}].compositionEntries[${entryIndex}]`;
      const concentrationBase = assertString(entry.concentrationBase, `${entryPath}.concentrationBase`);
      const normalizedBase = assertString(entry.normalizedBase, `${entryPath}.normalizedBase`);
      const chemicalForm = assertString(entry.chemicalForm, `${entryPath}.chemicalForm`);
      if (
        !isConcentrationBase(concentrationBase) ||
        !isConcentrationBase(normalizedBase) ||
        !isChemicalForm(chemicalForm)
      ) {
        invalid(`${entryPath} has invalid composition fields.`);
      }
      return {
        nutrientId: assertUuid(entry.nutrientId, `dosageSnapshots[${index}].compositionEntries[${entryIndex}].nutrientId`),
        declaredValue,
        concentrationBase,
        chemicalForm,
        normalizedValue,
        normalizedBase,
      } satisfies SnapshotCompositionEntry;
    });
    const priceCaptureRecord = assertPlainObject(record.priceCapture, `dosageSnapshots[${index}].priceCapture`);
    const applicationCaptureRecord = assertPlainObject(
      record.applicationCapture,
      `dosageSnapshots[${index}].applicationCapture`,
    );
    const legacyDensityValue = record.densityValue;
    const legacyDensityUnit = record.densityUnit;
    const hasLegacyDensityValue = legacyDensityValue !== undefined && legacyDensityValue !== null;
    const hasLegacyDensityUnit = legacyDensityUnit !== undefined && legacyDensityUnit !== null;
    if (hasLegacyDensityValue !== hasLegacyDensityUnit) {
      invalid(`dosageSnapshots[${index}] legacy density must include both value and unit.`);
    }

    const path = `dosageSnapshots[${index}]`;
    const physicalStateRaw = record.physicalState;
    let physicalState: DosageSnapshot["physicalState"] = hasLegacyDensityValue ? "LIQUID" : "SOLID";
    if (physicalStateRaw !== undefined && physicalStateRaw !== null) {
      const physicalStateString = assertString(physicalStateRaw, `${path}.physicalState`);
      if (!isFertilizerPhysicalState(physicalStateString)) {
        invalid(`${path}.physicalState is invalid.`);
      }
      physicalState = physicalStateString;
    }

    const packageQuantityValue =
      record.packageQuantityValue === undefined || record.packageQuantityValue === null
        ? undefined
        : assertFiniteNumber(record.packageQuantityValue, `${path}.packageQuantityValue`);
    const packageQuantityUnitRaw = record.packageQuantityUnit;
    let packageQuantityUnit: DosageSnapshot["packageQuantityUnit"];
    if (packageQuantityUnitRaw !== undefined && packageQuantityUnitRaw !== null) {
      const packageQuantityUnitString = assertString(packageQuantityUnitRaw, `${path}.packageQuantityUnit`);
      if (!isFertilizerPackageQuantityUnit(packageQuantityUnitString)) {
        invalid(`${path}.packageQuantityUnit is invalid.`);
      }
      packageQuantityUnit = packageQuantityUnitString;
    }
    const netWeightGrams =
      record.netWeightGrams === undefined || record.netWeightGrams === null
        ? undefined
        : assertFiniteNumber(record.netWeightGrams, `${path}.netWeightGrams`);

    const hasPartialPackage =
      packageQuantityValue !== undefined ||
      packageQuantityUnit !== undefined ||
      netWeightGrams !== undefined;
    const hasFullPackage =
      packageQuantityValue !== undefined &&
      packageQuantityUnit !== undefined &&
      netWeightGrams !== undefined;
    if (hasPartialPackage && !hasFullPackage) {
      invalid(`${path} package capture must include quantity, unit, and net weight together.`);
    }

    const priceCapture = readPriceCapture(priceCaptureRecord, `dosageSnapshots[${index}].priceCapture`);
    const applicationCapture = readApplicationCapture(
      applicationCaptureRecord,
      priceCaptureRecord,
      `dosageSnapshots[${index}].applicationCapture`,
    );
    const snapshot: DosageSnapshot = {
      id: assertUuid(record.id, `${path}.id`),
      fertilizerId: assertUuid(record.fertilizerId, `${path}.fertilizerId`),
      fertilizerName: assertString(record.fertilizerName, `${path}.fertilizerName`),
      compositionEntries: parsedEntries,
      physicalState,
      ...(hasFullPackage
        ? {
            packageQuantityValue: packageQuantityValue!,
            packageQuantityUnit: packageQuantityUnit!,
            netWeightGrams: netWeightGrams!,
          }
        : {}),
      priceCapture,
      snapshotOrigin,
      applicationCapture,
      createdAt: assertString(record.createdAt, `${path}.createdAt`),
    };

    return snapshot;
  });
}

function readPriceCapture(value: Record<string, unknown>, path: string): PriceCapture {
  assertPriceCapture(value, path);
  const status = assertString(value.status, `${path}.status`);
  if (status === "ABSENT") {
    return { status: "ABSENT" };
  }
  const currencyCode = assertString(value.currencyCode, `${path}.currencyCode`);
  const normalized = normalizeCurrencyCode(currencyCode);
  if (normalized === undefined || normalized !== currencyCode) {
    invalid(`${path}.currencyCode is invalid.`);
  }
  const packageContentUnit = assertString(value.packageContentUnit, `${path}.packageContentUnit`);
  if (!isPackageContentUnit(packageContentUnit)) {
    invalid(`${path}.packageContentUnit is invalid.`);
  }
  return {
    status: "PRESENT",
    monetaryAmount: assertFiniteNumber(value.monetaryAmount, `${path}.monetaryAmount`),
    currencyCode: normalized,
    packageContent: assertFiniteNumber(value.packageContent, `${path}.packageContent`),
    packageContentUnit,
    effectiveDate: assertString(value.effectiveDate, `${path}.effectiveDate`),
  };
}

function assertPriceCapture(value: Record<string, unknown>, path: string): void {
  const status = assertString(value.status, `${path}.status`);
  if (status === "ABSENT") {
    assertAllowedKeys(value, ["status"], path);
    return;
  }
  assertAllowedKeys(
    value,
    ["status", "monetaryAmount", "currencyCode", "packageContent", "packageContentUnit", "effectiveDate"],
    path,
  );
  if (status !== "PRESENT") {
    invalid(`${path}.status is invalid.`);
  }
  const currencyCode = assertString(value.currencyCode, `${path}.currencyCode`);
  const normalized = normalizeCurrencyCode(currencyCode);
  if (normalized === undefined || normalized !== currencyCode) {
    invalid(`${path}.currencyCode is invalid.`);
  }
  const effectiveDate = assertString(value.effectiveDate, `${path}.effectiveDate`);
  if (!isCivilDateString(effectiveDate)) {
    invalid(`${path}.effectiveDate must be YYYY-MM-DD.`);
  }
  const packageContentUnit = assertString(value.packageContentUnit, `${path}.packageContentUnit`);
  if (!isPackageContentUnit(packageContentUnit)) {
    invalid(`${path}.packageContentUnit is invalid.`);
  }
  const monetaryAmount = assertFiniteNumber(value.monetaryAmount, `${path}.monetaryAmount`);
  const packageContent = assertFiniteNumber(value.packageContent, `${path}.packageContent`);
  if (monetaryAmount <= 0 || packageContent <= 0) {
    invalid(`${path} price fields must be positive.`);
  }
}

function assertApplicationCapture(
  value: Record<string, unknown>,
  priceCapture: Record<string, unknown>,
  path: string,
): void {
  assertAllowedKeys(
    value,
    [
      "quantity",
      "quantityUnit",
      "referenceVolume",
      "referenceVolumeUnit",
      "captureDate",
      "unitPriceAmount",
      "unitPriceCurrencyCode",
    ],
    path,
  );
  if (
    value.quantity === undefined ||
    value.quantityUnit === undefined ||
    value.referenceVolume === undefined ||
    value.referenceVolumeUnit === undefined ||
    value.captureDate === undefined
  ) {
    invalid(`${path} is missing required fields.`);
  }
  const quantity = assertFiniteNumber(value.quantity, `${path}.quantity`);
  const referenceVolume = assertFiniteNumber(value.referenceVolume, `${path}.referenceVolume`);
  const quantityUnit = assertString(value.quantityUnit, `${path}.quantityUnit`);
  const referenceVolumeUnit = assertString(value.referenceVolumeUnit, `${path}.referenceVolumeUnit`);
  if (quantity < 0 || referenceVolume <= 0) {
    invalid(`${path} quantity or reference volume is invalid.`);
  }
  if (!isQuantityUnit(quantityUnit) || !isReferenceVolumeUnit(referenceVolumeUnit)) {
    invalid(`${path} units are invalid.`);
  }
  const captureDate = assertString(value.captureDate, `${path}.captureDate`);
  if (!isCivilDateString(captureDate)) {
    invalid(`${path}.captureDate must be YYYY-MM-DD.`);
  }

  const priceStatus = assertString(priceCapture.status, "priceCapture.status");
  if (priceStatus === "PRESENT") {
    const unitPriceAmount = assertFiniteNumber(value.unitPriceAmount, `${path}.unitPriceAmount`);
    const unitPriceCurrencyCode = assertString(value.unitPriceCurrencyCode, `${path}.unitPriceCurrencyCode`);
    if (unitPriceAmount <= 0) {
      invalid(`${path}.unitPriceAmount must be positive.`);
    }
    const normalized = normalizeCurrencyCode(unitPriceCurrencyCode);
    if (normalized === undefined || normalized !== unitPriceCurrencyCode) {
      invalid(`${path}.unitPriceCurrencyCode is invalid.`);
    }
    const effectiveDate = assertString(priceCapture.effectiveDate, "priceCapture.effectiveDate");
    if (captureDate !== effectiveDate) {
      invalid(`${path}.captureDate must match price effective date when price is present.`);
    }
    return;
  }

  if (value.unitPriceAmount !== undefined || value.unitPriceCurrencyCode !== undefined) {
    invalid(`${path} must not include unit price when price capture is absent.`);
  }
}

function readApplicationCapture(
  value: Record<string, unknown>,
  priceCaptureRecord: Record<string, unknown>,
  path: string,
): ApplicationCapture {
  assertApplicationCapture(value, priceCaptureRecord, path);
  const quantity = assertFiniteNumber(value.quantity, `${path}.quantity`);
  const referenceVolume = assertFiniteNumber(value.referenceVolume, `${path}.referenceVolume`);
  const quantityUnit = assertString(value.quantityUnit, `${path}.quantityUnit`);
  const referenceVolumeUnit = assertString(value.referenceVolumeUnit, `${path}.referenceVolumeUnit`);
  const captureDate = assertString(value.captureDate, `${path}.captureDate`);
  if (!isQuantityUnit(quantityUnit) || !isReferenceVolumeUnit(referenceVolumeUnit)) {
    invalid(`${path} units are invalid.`);
  }
  const base: ApplicationCapture = {
    quantity,
    quantityUnit,
    referenceVolume,
    referenceVolumeUnit,
    captureDate,
  };
  const priceStatus = assertString(priceCaptureRecord.status, `${path}.priceCapture.status`);
  if (priceStatus !== "PRESENT") {
    return base;
  }
  const unitPriceAmount = assertFiniteNumber(value.unitPriceAmount, `${path}.unitPriceAmount`);
  const unitPriceCurrencyCode = assertString(value.unitPriceCurrencyCode, `${path}.unitPriceCurrencyCode`);
  const normalized = normalizeCurrencyCode(unitPriceCurrencyCode);
  if (normalized === undefined || normalized !== unitPriceCurrencyCode) {
    invalid(`${path}.unitPriceCurrencyCode is invalid.`);
  }
  return {
    ...base,
    unitPriceAmount,
    unitPriceCurrencyCode: normalized,
  };
}

function assertFertilizerNameUniqueness(envelope: CultiviumBackupEnvelope): void {
  const seen = new Map<string, string>();
  for (const fertilizer of envelope.fertilizers) {
    const nameKey = normalizeFertilizerNameForComparison(fertilizer.name);
    const existingId = seen.get(nameKey);
    if (existingId !== undefined && existingId !== fertilizer.id) {
      invalid(
        `Backup contains duplicate fertilizer names ("${fertilizer.name}" conflicts with another fertilizer).`,
      );
    }
    seen.set(nameKey, fertilizer.id);
  }
}

function sanitizeNutritionProgramFertilizerDisplayOrders(envelope: CultiviumBackupEnvelope): void {
  const knownFertilizerIds = new Set(envelope.fertilizers.map((fertilizer) => fertilizer.id));
  const mutablePrograms = envelope.nutritionPrograms as CultiviumBackupEnvelope["nutritionPrograms"][number][];
  for (let index = 0; index < mutablePrograms.length; index += 1) {
    const program = mutablePrograms[index]!;
    const sanitizedOrder = sanitizeFertilizerDisplayOrderIdsForCatalog(
      program.fertilizerDisplayOrderIds,
      knownFertilizerIds,
    );
    const { fertilizerDisplayOrderIds: _currentOrder, ...programWithoutOrder } = program;
    mutablePrograms[index] =
      sanitizedOrder === undefined
        ? programWithoutOrder
        : { ...programWithoutOrder, fertilizerDisplayOrderIds: [...sanitizedOrder] };
  }
}

function assertPersistedDomainRecords(envelope: CultiviumBackupEnvelope): void {
  for (const nutrient of envelope.nutrients) {
    assertValidNutrientRecord(nutrient);
  }
  for (const fertilizer of envelope.fertilizers) {
    assertValidFertilizerRecord(fertilizer);
  }
  for (const composition of envelope.fertilizerCompositions) {
    assertValidFertilizerCompositionRecord(composition);
  }
  for (const price of envelope.fertilizerPrices) {
    assertValidFertilizerPriceRecord(price);
  }
  sanitizeNutritionProgramFertilizerDisplayOrders(envelope);
  for (const program of envelope.nutritionPrograms) {
    assertValidNutritionProgramRecord(program);
  }
  for (const week of envelope.weeks) {
    assertValidWeekRecord(toPersistedWeekRecord(week));
  }
  for (const recipe of envelope.recipes) {
    assertValidRecipeRecord(recipe);
  }
  for (const dosage of envelope.dosages) {
    const { referenceVolume: _rv, referenceVolumeUnit: _rvu, ...dosageRecord } = dosage;
    assertValidDosageRecord(dosageRecord);
  }
  for (const snapshot of envelope.dosageSnapshots) {
    assertValidDosageSnapshotRecord(snapshot);
  }
}

function toPersistedWeekRecord(week: BackupWeekRecord): {
  readonly id: string;
  readonly programId: string;
  readonly sortOrder: number;
  readonly label: string;
} {
  return {
    id: week.id,
    programId: week.nutritionProgramId,
    sortOrder: week.sortOrder,
    label: week.label,
  };
}

/**
 * Validates UUID format, per-collection id uniqueness, domain invariants, and referential
 * integrity for data already materialized in persistence (export) or about to replace it.
 */
export function assertPersistedEnvelopeIntegrity(envelope: CultiviumBackupEnvelope): void {
  for (const key of BACKUP_COLLECTION_KEYS) {
    assertUniqueIds(envelope[key], key);
  }
  assertFertilizerNameUniqueness(envelope);
  assertPersistedDomainRecords(envelope);
  assertBackupReferentialIntegrity(envelope);
}

export function assertBackupReferentialIntegrity(envelope: CultiviumBackupEnvelope): void {
  const nutrientIds = new Set(envelope.nutrients.map((item) => item.id));
  const fertilizerIds = new Set(envelope.fertilizers.map((item) => item.id));
  const programIds = new Set(envelope.nutritionPrograms.map((item) => item.id));
  const weekIds = new Set(envelope.weeks.map((item) => item.id));
  const recipeIds = new Set(envelope.recipes.map((item) => item.id));
  const snapshotIds = new Set(envelope.dosageSnapshots.map((item) => item.id));

  for (const composition of envelope.fertilizerCompositions) {
    if (!fertilizerIds.has(composition.fertilizerId) || !nutrientIds.has(composition.nutrientId)) {
      invalid("fertilizerCompositions reference missing fertilizer or nutrient.");
    }
  }

  const compositionPairs = new Set<string>();
  for (const composition of envelope.fertilizerCompositions) {
    const pair = `${composition.fertilizerId}:${composition.nutrientId}`;
    if (compositionPairs.has(pair)) {
      invalid("fertilizerCompositions contains duplicate fertilizer and nutrient pair.");
    }
    compositionPairs.add(pair);
  }

  for (const price of envelope.fertilizerPrices) {
    if (!fertilizerIds.has(price.fertilizerId)) {
      invalid("fertilizerPrices reference missing fertilizer.");
    }
  }

  const weekSortOrders = new Map<string, Set<number>>();
  for (const week of envelope.weeks) {
    if (!programIds.has(week.nutritionProgramId)) {
      invalid("weeks reference missing nutrition program.");
    }
    const orders = weekSortOrders.get(week.nutritionProgramId) ?? new Set<number>();
    if (orders.has(week.sortOrder)) {
      invalid("weeks contain duplicate sortOrder within the same program.");
    }
    orders.add(week.sortOrder);
    weekSortOrders.set(week.nutritionProgramId, orders);
  }

  const recipesByWeek = new Set<string>();
  for (const recipe of envelope.recipes) {
    if (!weekIds.has(recipe.weekId)) {
      invalid("recipes reference missing week.");
    }
    if (recipesByWeek.has(recipe.weekId)) {
      invalid("recipes contain duplicate weekId.");
    }
    recipesByWeek.add(recipe.weekId);
  }

  const recipeToProgram = new Map<string, CultiviumBackupEnvelope["nutritionPrograms"][number]>();
  const weekById = new Map(envelope.weeks.map((week) => [week.id, week]));
  const programById = new Map(envelope.nutritionPrograms.map((program) => [program.id, program]));
  for (const recipe of envelope.recipes) {
    const week = weekById.get(recipe.weekId);
    if (week === undefined) {
      continue;
    }
    const program = programById.get(week.nutritionProgramId);
    if (program !== undefined) {
      recipeToProgram.set(recipe.id, program);
    }
  }

  for (const dosage of envelope.dosages) {
    if (!recipeIds.has(dosage.recipeId) || !fertilizerIds.has(dosage.fertilizerId)) {
      invalid("dosages reference missing recipe or fertilizer.");
    }
    if (!snapshotIds.has(dosage.activeSnapshotId)) {
      invalid("dosages reference missing active snapshot.");
    }
    const program = recipeToProgram.get(dosage.recipeId);
    if (program === undefined) {
      invalid("dosages reference recipe without resolvable program.");
    }
    if (
      dosage.referenceVolume !== program.referenceVolume ||
      dosage.referenceVolumeUnit !== program.referenceVolumeUnit
    ) {
      invalid("dosages reference volume must match parent nutrition program.");
    }
  }

  for (const snapshot of envelope.dosageSnapshots) {
    if (!fertilizerIds.has(snapshot.fertilizerId)) {
      invalid(
        `dosageSnapshots reference missing fertilizer (${snapshot.fertilizerId}: "${snapshot.fertilizerName}").`,
      );
    }
    for (const entry of snapshot.compositionEntries) {
      if (!nutrientIds.has(entry.nutrientId)) {
        invalid("dosageSnapshots composition entry references missing nutrient.");
      }
    }
  }
}

export function validateBackupEnvelopeFromText(text: string): CultiviumBackupEnvelope {
  const parsed = parseBackupJsonText(text);
  const root = assertBackupRootShape(parsed);

  const envelope: CultiviumBackupEnvelope = {
    nutrients: parseNutrients(root.nutrients as unknown[]),
    fertilizers: parseFertilizers(root.fertilizers as unknown[]),
    fertilizerCompositions: parseCompositions(root.fertilizerCompositions as unknown[]),
    fertilizerPrices: parsePrices(root.fertilizerPrices as unknown[]),
    nutritionPrograms: parsePrograms(root.nutritionPrograms as unknown[]),
    weeks: parseWeeks(root.weeks as unknown[]),
    recipes: parseRecipes(root.recipes as unknown[]),
    dosages: parseDosages(root.dosages as unknown[]),
    dosageSnapshots: parseSnapshots(root.dosageSnapshots as unknown[]),
  };

  for (const key of BACKUP_COLLECTION_KEYS) {
    assertUniqueIds(envelope[key], key);
  }

  const repaired = repairMissingFertilizersFromSnapshots(envelope);
  sanitizeNutritionProgramFertilizerDisplayOrders(repaired);
  assertFertilizerNameUniqueness(repaired);
  assertBackupReferentialIntegrity(repaired);
  return repaired;
}

export function validateBackupEnvelopeFromUnknown(value: unknown): CultiviumBackupEnvelope {
  return validateBackupEnvelopeFromText(JSON.stringify(value));
}