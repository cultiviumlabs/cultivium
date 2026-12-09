import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../fertilizers/fertilizer-test-fixtures";
import { createFertilizerComposition } from "../fertilizer-compositions/fertilizer-composition";
import { computeDosageNutrientDeliveries } from "../recipe-nutrient-delivery/compute-recipe-nutrient-delivery";
import type { SnapshotCompositionEntry } from "../dosage-snapshots/snapshot-composition-entry";
import {
  applyZeroDoseThreshold,
  buildCoefficientColumnAtWizardVolume,
  nnlsLawsonHanson,
  scaleNutrientTargetsToWizardVolume,
  solveWeekFormulation,
  type FormulationProblem,
} from "./index";

const NUTRIENT_N = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const NUTRIENT_P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const domain = { createId: (): string => crypto.randomUUID(), now: () => new Date() };

function entry(
  partial: Pick<SnapshotCompositionEntry, "nutrientId" | "normalizedValue" | "normalizedBase">,
): SnapshotCompositionEntry {
  return {
    declaredValue: partial.normalizedValue,
    concentrationBase: partial.normalizedBase,
    chemicalForm: "N",
    ...partial,
  };
}

describe("nutrition-formulation", () => {
  it("builds solid and liquid coefficient columns at wizard volume with quantity one", () => {
    const solid = createTestFertilizer({ name: "Solid N" }, domain);
    const solidCompositions = [
      createFertilizerComposition(
        {
          fertilizerId: solid.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const solidColumn = buildCoefficientColumnAtWizardVolume(solid, solidCompositions, 9);
    expect(solidColumn?.quantityUnit).toBe("G");
    expect(solidColumn?.unitColumnMgByNutrientId.get(NUTRIENT_N)).toBeCloseTo(100, 5);

    const liquid = createTestFertilizer({ name: "Liquid N", physicalState: "LIQUID" }, domain);
    const liquidCompositions = [
      createFertilizerComposition(
        {
          fertilizerId: liquid.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 2.5,
          concentrationBase: "G_PER_L",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const liquidColumn = buildCoefficientColumnAtWizardVolume(liquid, liquidCompositions, 9);
    expect(liquidColumn?.quantityUnit).toBe("ML");
    expect(liquidColumn?.unitColumnMgByNutrientId.get(NUTRIENT_N)).toBeCloseTo(2.5, 5);
  });

  it("scales identity doses 3 L to 9 L (0.1 g to 0.3 g, 10 mg N to 30 mg N)", () => {
    const fert = createTestFertilizer({ name: "Fert A" }, domain);
    const compositions = [
      createFertilizerComposition(
        {
          fertilizerId: fert.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const column = buildCoefficientColumnAtWizardVolume(fert, compositions, 9)!;
    const refDelivery = computeDosageNutrientDeliveries(3, {
      quantity: 0.1,
      quantityUnit: "G",
      compositionEntries: compositions.map((c) => ({
        nutrientId: c.nutrientId,
        declaredValue: c.declaredValue,
        concentrationBase: c.concentrationBase,
        chemicalForm: c.chemicalForm,
        normalizedValue: c.normalizedValue,
        normalizedBase: c.normalizedBase,
      })),
      physicalState: fert.physicalState,
      packageQuantityValue: fert.packageQuantityValue!,
      packageQuantityUnit: fert.packageQuantityUnit!,
      netWeightGrams: fert.netWeightGrams!,
    });
    expect(refDelivery.amounts.get(NUTRIENT_N)).toBeCloseTo(10, 5);

    const scaledTargets = scaleNutrientTargetsToWizardVolume(
      [{ nutrientId: NUTRIENT_N, amountMg: refDelivery.amounts.get(NUTRIENT_N)! }],
      3,
      9,
    );
    expect(scaledTargets.get(NUTRIENT_N)).toBeCloseTo(30, 5);

    const problem: FormulationProblem = {
      wizardVolumeLiters: 9,
      referenceVolumeLiters: 3,
      scaledTargetMgByNutrientId: scaledTargets,
      referenceDoseByFertilizerId: new Map([[fert.id, 0.1]]),
      candidateFertilizerIds: [fert.id],
      candidates: [column],
      algorithmId: "nnls",
      algorithmParameters: {},
    };
    const result = solveWeekFormulation(problem);
    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      return;
    }
    expect(result.path).toBe("identity");
    expect(result.doses).toHaveLength(1);
    expect(result.doses[0]?.quantity).toBeCloseTo(0.3, 5);
    expect(result.fittedMgByNutrientId.get(NUTRIENT_N)).toBeCloseTo(30, 4);
  });

  it("replays reference doses when V_wiz equals V_ref", () => {
    const fertA = createTestFertilizer({ name: "A" }, domain);
    const fertB = createTestFertilizer({ name: "B" }, domain);
    const compA = [
      createFertilizerComposition(
        {
          fertilizerId: fertA.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 20,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const compB = [
      createFertilizerComposition(
        {
          fertilizerId: fertB.id,
          nutrientId: NUTRIENT_P,
          nutrientSymbol: "P",
          declaredValue: 15,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
        domain,
      ),
    ];
    const colA = buildCoefficientColumnAtWizardVolume(fertA, compA, 100)!;
    const colB = buildCoefficientColumnAtWizardVolume(fertB, compB, 100)!;
    const problem: FormulationProblem = {
      wizardVolumeLiters: 100,
      referenceVolumeLiters: 100,
      scaledTargetMgByNutrientId: new Map([
        [NUTRIENT_N, 4000],
        [NUTRIENT_P, 2250],
      ]),
      referenceDoseByFertilizerId: new Map([
        [fertA.id, 20],
        [fertB.id, 15],
      ]),
      candidateFertilizerIds: [fertA.id, fertB.id],
      candidates: [colA, colB],
      algorithmId: "nnls",
      algorithmParameters: {},
    };
    const result = solveWeekFormulation(problem);
    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      return;
    }
    expect(result.path).toBe("identity");
    const doseA = result.doses.find((d) => d.fertilizerId === fertA.id);
    const doseB = result.doses.find((d) => d.fertilizerId === fertB.id);
    expect(doseA?.quantity).toBeCloseTo(20, 5);
    expect(doseB?.quantity).toBeCloseTo(15, 5);
  });

  it("uses NNLS for superset candidates and keeps quantities non-negative", () => {
    const fertA = createTestFertilizer({ name: "A" }, domain);
    const fertB = createTestFertilizer({ name: "B" }, domain);
    const fertC = createTestFertilizer({ name: "C" }, domain);
    const compA = [
      createFertilizerComposition(
        {
          fertilizerId: fertA.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 100,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const compB = [
      createFertilizerComposition(
        {
          fertilizerId: fertB.id,
          nutrientId: NUTRIENT_P,
          nutrientSymbol: "P",
          declaredValue: 100,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
        domain,
      ),
    ];
    const compC = [
      createFertilizerComposition(
        {
          fertilizerId: fertC.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 50,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const colA = buildCoefficientColumnAtWizardVolume(fertA, compA, 100)!;
    const colB = buildCoefficientColumnAtWizardVolume(fertB, compB, 100)!;
    const colC = buildCoefficientColumnAtWizardVolume(fertC, compC, 100)!;
    const problem: FormulationProblem = {
      wizardVolumeLiters: 100,
      referenceVolumeLiters: 100,
      scaledTargetMgByNutrientId: new Map([
        [NUTRIENT_N, 10_000],
        [NUTRIENT_P, 5000],
      ]),
      referenceDoseByFertilizerId: new Map([
        [fertA.id, 10],
        [fertB.id, 5],
      ]),
      candidateFertilizerIds: [fertA.id, fertB.id, fertC.id],
      candidates: [colA, colB, colC],
      algorithmId: "nnls",
      algorithmParameters: {},
    };
    const result = solveWeekFormulation(problem);
    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      return;
    }
    expect(result.path).toBe("nnls");
    for (const dose of result.doses) {
      expect(dose.quantity).toBeGreaterThanOrEqual(0);
    }
    expect(result.residualSumOfSquares).toBeGreaterThanOrEqual(0);
  });

  it("applies zero dose threshold in planning units", () => {
    expect(applyZeroDoseThreshold(0.0005, 0.001)).toBe(0);
    expect(applyZeroDoseThreshold(0.002, 0.001)).toBeCloseTo(0.002, 5);
  });

  it("succeeds with zero-supply target when no candidate contributes that nutrient", () => {
    const fert = createTestFertilizer({ name: "N only" }, domain);
    const compositions = [
      createFertilizerComposition(
        {
          fertilizerId: fert.id,
          nutrientId: NUTRIENT_N,
          nutrientSymbol: "N",
          declaredValue: 10,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "N",
        },
        domain,
      ),
    ];
    const column = buildCoefficientColumnAtWizardVolume(fert, compositions, 100)!;
    const problem: FormulationProblem = {
      wizardVolumeLiters: 100,
      referenceVolumeLiters: 100,
      scaledTargetMgByNutrientId: new Map([
        [NUTRIENT_N, 100],
        [NUTRIENT_P, 100],
      ]),
      referenceDoseByFertilizerId: new Map(),
      candidateFertilizerIds: [fert.id],
      candidates: [column],
      algorithmId: "nnls",
      algorithmParameters: {},
    };
    const result = solveWeekFormulation(problem);
    expect(result.kind).toBe("success");
    if (result.kind !== "success") {
      return;
    }
    expect(result.unsuppliedTargetNutrientIds).toEqual([NUTRIENT_P]);
    expect(result.fittedMgByNutrientId.get(NUTRIENT_P)).toBe(0);
    expect(result.fittedMgByNutrientId.get(NUTRIENT_N)).toBeCloseTo(100, 2);
  });

  it("blocks when a target nutrient is delivery-unavailable on every candidate", () => {
    const column = {
      fertilizerId: "fert-1",
      quantityUnit: "G" as const,
      unitColumnMgByNutrientId: new Map<string, number>(),
      unavailableNutrientIds: new Set([NUTRIENT_P]),
    };
    const problem: FormulationProblem = {
      wizardVolumeLiters: 100,
      referenceVolumeLiters: 100,
      scaledTargetMgByNutrientId: new Map([[NUTRIENT_P, 100]]),
      referenceDoseByFertilizerId: new Map(),
      candidateFertilizerIds: [column.fertilizerId],
      candidates: [column],
      algorithmId: "nnls",
      algorithmParameters: {},
    };
    const result = solveWeekFormulation(problem);
    expect(result.kind).toBe("blocked");
    if (result.kind !== "blocked") {
      return;
    }
    expect(result.unavailableNutrientIds).toContain(NUTRIENT_P);
  });

  it("nnlsLawsonHanson returns non-negative solutions", () => {
    const A = [
      [1, 0],
      [0, 1],
      [1, 1],
    ];
    const b = [1, 1, 1];
    const x = nnlsLawsonHanson(A, b);
    expect(x[0]).toBeGreaterThanOrEqual(0);
    expect(x[1]).toBeGreaterThanOrEqual(0);
  });
});