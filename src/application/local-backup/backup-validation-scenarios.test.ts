import { describe, expect, it } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { resolveDosageSnapshotDependencies } from "../../domain/dosage-snapshots/dosage-snapshot";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { createRecipe } from "../../domain/nutrition-programs/recipe";
import { createWeek } from "../../domain/nutrition-programs/week";
import { createNutrientSeed } from "../../domain/nutrients/seed";
import { ApplicationError } from "../shared/application-error";
import {
  BACKUP_COLLECTION_KEYS,
  createEmptyBackupEnvelope,
  type CultiviumBackupEnvelope,
} from "./backup-envelope";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { parseBackupJsonText } from "./parse-backup-json";
import { validateBackupEnvelopeFromText } from "./validate-backup-envelope";
import { validateLocalBackupTextUseCase } from "./import-local-backup";

const domainDeps = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T20:00:00.000Z"),
};

function expectInvalidEnvelope(
  json: string,
  options: { code?: string; messageIncludes?: string } = {},
): void {
  try {
    validateBackupEnvelopeFromText(json);
    expect.fail("expected backup validation to fail");
  } catch (error) {
    expect(error).toBeInstanceOf(ApplicationError);
    const appError = error as ApplicationError;
    expect(appError.code).toBe(options.code ?? LocalBackupApplicationErrorCode.INVALID_ENVELOPE);
    if (options.messageIncludes !== undefined) {
      expect(appError.message).toContain(options.messageIncludes);
    }
  }
}

function mutateJson(json: string, mutator: (root: Record<string, unknown>) => void): string {
  const root = parseBackupJsonText(json) as Record<string, unknown>;
  for (const key of BACKUP_COLLECTION_KEYS) {
    if (!(key in root)) {
      root[key] = [];
    }
  }
  mutator(root);
  return JSON.stringify(root);
}

function fertilizerBackupRecord(fertilizer: ReturnType<typeof createTestFertilizer>) {
  return {
    id: fertilizer.id,
    name: fertilizer.name,
    description: fertilizer.description,
    physicalState: fertilizer.physicalState,
    physicalPropertiesStatus: fertilizer.physicalPropertiesStatus,
    packageQuantityValue: fertilizer.packageQuantityValue,
    packageQuantityUnit: fertilizer.packageQuantityUnit,
    netWeightGrams: fertilizer.netWeightGrams,
    ...(fertilizer.waterSolubilityGramsPerLiterAt20C !== undefined
      ? { waterSolubilityGramsPerLiterAt20C: fertilizer.waterSolubilityGramsPerLiterAt20C }
      : {}),
    ...(fertilizer.aqueousSolutionPhOnePercent !== undefined
      ? { aqueousSolutionPhOnePercent: fertilizer.aqueousSolutionPhOnePercent }
      : {}),
    ...(fertilizer.aqueousSolutionConductivityMicrosiemensPerCm !== undefined
      ? {
          aqueousSolutionConductivityMicrosiemensPerCm:
            fertilizer.aqueousSolutionConductivityMicrosiemensPerCm,
        }
      : {}),
    isArchived: fertilizer.isArchived,
    createdAt: fertilizer.createdAt,
    updatedAt: fertilizer.updatedAt,
  };
}

function priceBackupRecord(price: ReturnType<typeof createFertilizerPrice>) {
  return {
    id: price.id,
    fertilizerId: price.fertilizerId,
    monetaryAmount: price.monetaryAmount,
    currencyCode: price.currencyCode,
    packageContent: price.packageContent,
    packageContentUnit: price.packageContentUnit,
    effectiveDate: price.effectiveDate,
    createdAt: price.createdAt,
  };
}

function buildRichBackupFixture(): CultiviumBackupEnvelope {
  const snapshotDomain = resolveDosageSnapshotDependencies(domainDeps);
  const seedNutrients = createNutrientSeed(domainDeps);
  const nutrient = seedNutrients[0];
  if (nutrient === undefined) {
    throw new Error("Expected nutrient seed");
  }
  const fertilizer = createTestFertilizer({ name: "Fixture blend" }, domainDeps);
  const composition = createFertilizerComposition(
    {
      fertilizerId: fertilizer.id,
      nutrientId: nutrient.id,
      nutrientSymbol: nutrient.symbol,
      declaredValue: 12,
      concentrationBase: "PERCENT_MASS_MASS",
      chemicalForm: "N",
    },
    domainDeps,
  );
  const price = createFertilizerPrice(
    {
      fertilizerId: fertilizer.id,
      monetaryAmount: 40,
      currencyCode: "USD",
      packageContent: 20,
      packageContentUnit: "KG",
      effectiveDate: "2026-12-07",
    },
    domainDeps,
  );
  const program = createNutritionProgram({ name: "Fixture program" }, domainDeps);
  const week = createWeek({ programId: program.id, sortOrder: 1, label: "Week 1" }, domainDeps);
  const recipe = createRecipe({ weekId: week.id }, domainDeps);
  const snapshot = buildDosageSnapshot(
    {
      fertilizer,
      compositions: [composition],
      snapshotOrigin: "USER_CREATION",
      quantity: 3,
      quantityUnit: "G",
      referenceVolume: program.referenceVolume,
      referenceVolumeUnit: program.referenceVolumeUnit,
      vigentePrice: price,
    },
    snapshotDomain,
  );
  const dosage = createDosage(
    {
      recipeId: recipe.id,
      fertilizerId: fertilizer.id,
      activeSnapshotId: snapshot.id,
      quantity: 3,
      quantityUnit: "G",
      sortOrder: 1,
    },
    domainDeps,
  );

  return {
    nutrients: [nutrient],
    fertilizers: [fertilizerBackupRecord(fertilizer) as (typeof fertilizer)],
    fertilizerCompositions: [composition],
    fertilizerPrices: [priceBackupRecord(price)],
    nutritionPrograms: [program],
    weeks: [
      {
        id: week.id,
        nutritionProgramId: program.id,
        sortOrder: week.sortOrder,
        label: week.label,
      },
    ],
    recipes: [recipe],
    dosages: [
      {
        ...dosage,
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: program.referenceVolumeUnit,
      },
    ],
    dosageSnapshots: [snapshot],
  };
}

function envelopeToBackupJson(envelope: CultiviumBackupEnvelope): string {
  return JSON.stringify({
    ...envelope,
    fertilizers: envelope.fertilizers.map((fertilizer) => fertilizerBackupRecord(fertilizer)),
  });
}

function validatedRichBackupJson(): string {
  const validated = validateBackupEnvelopeFromText(JSON.stringify(buildRichBackupFixture()));
  return envelopeToBackupJson(validated);
}

describe("local-data-and-backup — envelope shape", () => {
  it("accepts empty backup with nine collection arrays", () => {
    const json = JSON.stringify(createEmptyBackupEnvelope());
    const envelope = validateBackupEnvelopeFromText(json);
    for (const key of BACKUP_COLLECTION_KEYS) {
      expect(Array.isArray(envelope[key])).toBe(true);
      expect(envelope[key]).toHaveLength(0);
    }
  });

  it("rejects missing required collection key", () => {
    const root = { ...createEmptyBackupEnvelope() } as Record<string, unknown>;
    delete root.dosageSnapshots;
    expectInvalidEnvelope(JSON.stringify(root), { messageIncludes: 'missing required collection "dosageSnapshots"' });
  });

  it("rejects collection that is not an array", () => {
    const root = { ...createEmptyBackupEnvelope(), fertilizers: {} };
    expectInvalidEnvelope(JSON.stringify(root), { messageIncludes: 'Collection "fertilizers" must be an array' });
  });

  it("rejects invalid JSON", () => {
    try {
      parseBackupJsonText("{ not-json");
      expect.fail("expected parse failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApplicationError);
      expect((error as ApplicationError).code).toBe(LocalBackupApplicationErrorCode.INVALID_JSON);
    }
  });
});

describe("local-data-and-backup — inventory and identifiers", () => {
  const validJson = validatedRichBackupJson;

  it("rejects unknown property on nutrient record", () => {
    const json = mutateJson(validJson(), (root) => {
      const nutrients = root.nutrients as Record<string, unknown>[];
      nutrients[0] = { ...nutrients[0], extra: true };
    });
    expectInvalidEnvelope(json, { messageIncludes: "unknown property" });
  });

  it("rejects nutrient missing atomicMass", () => {
    const json = mutateJson(validJson(), (root) => {
      const nutrients = root.nutrients as Record<string, unknown>[];
      const { atomicMass: _removed, ...rest } = nutrients[0]!;
      nutrients[0] = rest;
    });
    expectInvalidEnvelope(json, { messageIncludes: "atomicMass" });
  });

  it("rejects duplicate dosage ids", () => {
    const json = mutateJson(validJson(), (root) => {
      const dosages = root.dosages as Record<string, unknown>[];
      dosages.push({ ...dosages[0] });
    });
    expectInvalidEnvelope(json, { messageIncludes: 'Duplicate id "' });
  });

  it("rejects invalid UUID references", () => {
    const json = mutateJson(validJson(), (root) => {
      const dosages = root.dosages as Record<string, unknown>[];
      dosages[0] = { ...dosages[0], activeSnapshotId: "not-a-uuid" };
    });
    expectInvalidEnvelope(json, { messageIncludes: "version 4 UUID" });
  });

  it("rejects duplicate fertilizer and nutrient composition pair", () => {
    const json = mutateJson(validJson(), (root) => {
      const compositions = root.fertilizerCompositions as Record<string, unknown>[];
      compositions.push({ ...compositions[0], id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" });
    });
    expectInvalidEnvelope(json, { messageIncludes: "duplicate fertilizer and nutrient pair" });
  });

  it("rejects duplicate fertilizer names", () => {
    const json = mutateJson(validJson(), (root) => {
      const fertilizers = root.fertilizers as Record<string, unknown>[];
      fertilizers.push({
        ...fertilizers[0],
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      });
    });
    expectInvalidEnvelope(json, { messageIncludes: "duplicate fertilizer names" });
  });
});

describe("local-data-and-backup — prices and program graph", () => {
  const validJson = validatedRichBackupJson;

  it("rejects zero monetary amount on fertilizerPrices", () => {
    const json = mutateJson(validJson(), (root) => {
      const prices = root.fertilizerPrices as Record<string, unknown>[];
      prices[0] = { ...prices[0], monetaryAmount: 0 };
    });
    expectInvalidEnvelope(json, { messageIncludes: "monetary amount" });
  });

  it("rejects invalid currency code on fertilizerPrices", () => {
    const json = mutateJson(validJson(), (root) => {
      const prices = root.fertilizerPrices as Record<string, unknown>[];
      prices[0] = { ...prices[0], currencyCode: "US" };
    });
    expectInvalidEnvelope(json, { messageIncludes: "currencyCode" });
  });

  it("rejects effectiveDate with time component", () => {
    const json = mutateJson(validJson(), (root) => {
      const prices = root.fertilizerPrices as Record<string, unknown>[];
      prices[0] = { ...prices[0], effectiveDate: "2026-12-07T12:00:00.000Z" };
    });
    expectInvalidEnvelope(json, { messageIncludes: "effectiveDate" });
  });

  it("accepts optional store label on fertilizerPrices", () => {
    const json = mutateJson(validJson(), (root) => {
      const prices = root.fertilizerPrices as Record<string, unknown>[];
      prices[0] = { ...prices[0], store: "Agro Supply" };
    });
    const envelope = validateBackupEnvelopeFromText(json);
    expect(envelope.fertilizerPrices[0]?.store).toBe("Agro Supply");
  });

  it("rejects dosage pointing to missing active snapshot", () => {
    const json = mutateJson(validJson(), (root) => {
      const dosages = root.dosages as Record<string, unknown>[];
      dosages[0] = {
        ...dosages[0],
        activeSnapshotId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      };
    });
    expectInvalidEnvelope(json, { messageIncludes: "missing active snapshot" });
  });

  it("rejects duplicate sortOrder within the same program", () => {
    const json = mutateJson(validJson(), (root) => {
      const weeks = root.weeks as Record<string, unknown>[];
      weeks.push({
        id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        nutritionProgramId: weeks[0]?.nutritionProgramId,
        sortOrder: weeks[0]?.sortOrder,
        label: "Week 2",
      });
    });
    expectInvalidEnvelope(json, { messageIncludes: "duplicate sortOrder" });
  });

  it("rejects duplicate weekId on recipes", () => {
    const json = mutateJson(validJson(), (root) => {
      const recipes = root.recipes as Record<string, unknown>[];
      recipes.push({ ...recipes[0], id: "ffffffff-ffff-4fff-8fff-ffffffffffff" });
    });
    expectInvalidEnvelope(json, { messageIncludes: "duplicate weekId" });
  });

  it("accepts programs without fertilizer display order ids", () => {
    expect(() => validateBackupEnvelopeFromText(validJson())).not.toThrow();
  });

  it("rejects duplicate fertilizer ids in program display order", () => {
    const json = mutateJson(validJson(), (root) => {
      const fertilizers = root.fertilizers as Record<string, unknown>[];
      const fertilizerId = fertilizers[0]?.id as string;
      const programs = root.nutritionPrograms as Record<string, unknown>[];
      programs[0] = {
        ...programs[0],
        fertilizerDisplayOrderIds: [fertilizerId, fertilizerId],
      };
    });
    expectInvalidEnvelope(json, { messageIncludes: "duplicate fertilizer ids" });
  });

  it("strips unknown fertilizer ids from program display order on import", () => {
    const json = mutateJson(validJson(), (root) => {
      const fertilizers = root.fertilizers as Record<string, unknown>[];
      const fertilizerId = fertilizers[0]?.id as string;
      const programs = root.nutritionPrograms as Record<string, unknown>[];
      programs[0] = {
        ...programs[0],
        fertilizerDisplayOrderIds: [
          fertilizerId,
          "99999999-9999-4999-8999-999999999999",
        ],
      };
    });
    const envelope = validateBackupEnvelopeFromText(json);
    expect(envelope.nutritionPrograms[0]?.fertilizerDisplayOrderIds).toEqual([
      envelope.fertilizers[0]?.id ?? "",
    ]);
  });
});

describe("local-data-and-backup — validation before replace", () => {
  it("returns summary counts without mutating storage", () => {
    const json = validatedRichBackupJson();
    const result = validateLocalBackupTextUseCase(json);
    expect(result.summary).toEqual({
      nutrients: 1,
      fertilizers: 1,
      fertilizerCompositions: 1,
      fertilizerPrices: 1,
      nutritionPrograms: 1,
      weeks: 1,
      recipes: 1,
      dosages: 1,
      dosageSnapshots: 1,
    });
  });
});