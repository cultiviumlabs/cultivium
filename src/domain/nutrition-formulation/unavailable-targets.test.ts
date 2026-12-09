import { describe, expect, it } from "vitest";
import {
  classifyFormulationTargets,
  findDeliveryUnavailableTargetNutrients,
} from "./unavailable-targets";
import type { FormulationCandidateColumn } from "./types";

const NUTRIENT_N = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const NUTRIENT_P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NUTRIENT_K = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function column(
  partial: Pick<FormulationCandidateColumn, "fertilizerId"> &
    Partial<Pick<FormulationCandidateColumn, "unitColumnMgByNutrientId" | "unavailableNutrientIds">>,
): FormulationCandidateColumn {
  return {
    quantityUnit: "G",
    unitColumnMgByNutrientId: partial.unitColumnMgByNutrientId ?? new Map(),
    unavailableNutrientIds: partial.unavailableNutrientIds ?? new Set(),
    fertilizerId: partial.fertilizerId,
  };
}

describe("formulation target classification", () => {
  it("marks delivery-unavailable when every column blocks the nutrient", () => {
    const candidates = [
      column({
        fertilizerId: "f1",
        unavailableNutrientIds: new Set([NUTRIENT_K]),
      }),
      column({
        fertilizerId: "f2",
        unavailableNutrientIds: new Set([NUTRIENT_K]),
      }),
    ];
    expect(findDeliveryUnavailableTargetNutrients([NUTRIENT_K], candidates)).toEqual([NUTRIENT_K]);
    expect(classifyFormulationTargets([NUTRIENT_K], candidates).unsuppliedTargetNutrientIds).toEqual(
      [],
    );
  });

  it("marks zero-supply when columns are computable but none contribute positive mg", () => {
    const candidates = [
      column({
        fertilizerId: "f1",
        unitColumnMgByNutrientId: new Map([[NUTRIENT_N, 50]]),
      }),
      column({
        fertilizerId: "f2",
        unitColumnMgByNutrientId: new Map([[NUTRIENT_N, 20]]),
      }),
    ];
    const classification = classifyFormulationTargets([NUTRIENT_N, NUTRIENT_P], candidates);
    expect(classification.suppliedTargetNutrientIds).toEqual([NUTRIENT_N]);
    expect(classification.unsuppliedTargetNutrientIds).toEqual([NUTRIENT_P]);
    expect(classification.deliveryUnavailableNutrientIds).toEqual([]);
  });

  it("treats partial delivery blocks with zero mg as zero-supply, not delivery-unavailable", () => {
    const candidates = [
      column({
        fertilizerId: "f1",
        unavailableNutrientIds: new Set([NUTRIENT_P]),
      }),
      column({
        fertilizerId: "f2",
        unitColumnMgByNutrientId: new Map([[NUTRIENT_P, 0]]),
      }),
    ];
    expect(classifyFormulationTargets([NUTRIENT_P], candidates).unsuppliedTargetNutrientIds).toEqual(
      [NUTRIENT_P],
    );
    expect(findDeliveryUnavailableTargetNutrients([NUTRIENT_P], candidates)).toEqual([]);
  });
});