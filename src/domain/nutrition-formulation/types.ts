import type { QuantityUnit } from "../dosage-units/quantity-unit";

export type FormulationWeekPath = "identity" | "nnls";

export type FieldSpec = {
  readonly id: string;
  readonly label: string;
  readonly defaultValue: number;
  readonly min?: number;
  readonly max?: number;
};

export type FormulationCandidateColumn = {
  readonly fertilizerId: string;
  readonly quantityUnit: QuantityUnit;
  /** Milligrams delivered per one planning unit (g or mL) in the wizard batch. */
  readonly unitColumnMgByNutrientId: ReadonlyMap<string, number>;
  readonly unavailableNutrientIds: ReadonlySet<string>;
};

export type FormulationProblem = {
  readonly wizardVolumeLiters: number;
  readonly referenceVolumeLiters: number;
  /** Reference-target nutrients only, scaled to the wizard batch (mg). */
  readonly scaledTargetMgByNutrientId: ReadonlyMap<string, number>;
  /** Positive reference dosage per fertilizer at V_ref (aggregated if repeated). */
  readonly referenceDoseByFertilizerId: ReadonlyMap<string, number>;
  readonly candidateFertilizerIds: readonly string[];
  readonly candidates: readonly FormulationCandidateColumn[];
  readonly algorithmId: string;
  readonly algorithmParameters: Readonly<Record<string, number>>;
};

export type FormulationDose = {
  readonly fertilizerId: string;
  readonly quantity: number;
  readonly quantityUnit: QuantityUnit;
};

export type FormulationSuccess = {
  readonly kind: "success";
  readonly path: FormulationWeekPath;
  readonly doses: readonly FormulationDose[];
  readonly fittedMgByNutrientId: ReadonlyMap<string, number>;
  /** Reference targets with no positive contribution from any candidate (fitted 0 mg). */
  readonly unsuppliedTargetNutrientIds: readonly string[];
  readonly residualSumOfSquares: number;
};

export type FormulationBlocked = {
  readonly kind: "blocked";
  readonly unavailableNutrientIds: readonly string[];
  readonly message: string;
};

export type FormulationResult = FormulationSuccess | FormulationBlocked;