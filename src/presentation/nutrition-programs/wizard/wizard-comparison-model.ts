import type { WizardWeekFormulationOutcome } from "../../../application/nutrition-programs/wizard/run-wizard-formulation";

export type WizardNutrientComparisonRow = {
  readonly nutrientId: string;
  readonly targetMg: number | null;
  readonly calculatedMg: number;
  readonly deltaMg: number | null;
  readonly mgPerLiter: number;
  readonly isExtra: boolean;
  readonly isUnsupplied: boolean;
};

export function buildWizardNutrientComparisonRows(
  week: WizardWeekFormulationOutcome,
  wizardVolumeLiters: number,
): WizardNutrientComparisonRow[] {
  if (week.result.kind !== "success") {
    return [];
  }
  const targetById = week.scaledTargetMgByNutrientId;
  const fitted = week.result.fittedMgByNutrientId;
  const unsuppliedSet = new Set(week.result.unsuppliedTargetNutrientIds);
  const nutrientIds = new Set<string>([
    ...Object.keys(targetById),
    ...fitted.keys(),
    ...week.result.unsuppliedTargetNutrientIds,
  ]);
  const rows: WizardNutrientComparisonRow[] = [];
  for (const nutrientId of nutrientIds) {
    const targetMg = targetById[nutrientId] ?? null;
    const calculatedMg = fitted.get(nutrientId) ?? 0;
    const isExtra = targetMg === null && calculatedMg > 0;
    const isUnsupplied = unsuppliedSet.has(nutrientId);
    const deltaMg = targetMg === null ? null : calculatedMg - targetMg;
    rows.push({
      nutrientId,
      targetMg,
      calculatedMg,
      deltaMg,
      mgPerLiter: wizardVolumeLiters > 0 ? calculatedMg / wizardVolumeLiters : 0,
      isExtra,
      isUnsupplied,
    });
  }
  return rows.sort((left, right) => left.nutrientId.localeCompare(right.nutrientId));
}