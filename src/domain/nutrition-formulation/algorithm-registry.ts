import type { FieldSpec } from "./types";

export const NNLS_ALGORITHM_ID = "nnls";

export const NNLS_ZERO_DOSE_THRESHOLD_PARAM = "zeroDoseThreshold";

export const DEFAULT_ZERO_DOSE_THRESHOLD = 0.001;

export type RegisteredFormulationAlgorithm = {
  readonly id: string;
  readonly label: string;
  readonly parameters: readonly FieldSpec[];
};

export const NNLS_ALGORITHM: RegisteredFormulationAlgorithm = {
  id: NNLS_ALGORITHM_ID,
  label: "Non-negative least squares (NNLS)",
  parameters: [
    {
      id: NNLS_ZERO_DOSE_THRESHOLD_PARAM,
      label: "Zero dose threshold (g or mL)",
      defaultValue: DEFAULT_ZERO_DOSE_THRESHOLD,
      min: 0,
    },
  ],
};

const REGISTRY: readonly RegisteredFormulationAlgorithm[] = [NNLS_ALGORITHM];

export function listFormulationAlgorithms(): readonly RegisteredFormulationAlgorithm[] {
  return REGISTRY;
}

export function getFormulationAlgorithm(id: string): RegisteredFormulationAlgorithm | undefined {
  return REGISTRY.find((entry) => entry.id === id);
}

export function resolveAlgorithmParameters(
  algorithm: RegisteredFormulationAlgorithm,
  values: Readonly<Record<string, number>> | undefined,
): Record<string, number> {
  const resolved: Record<string, number> = {};
  for (const field of algorithm.parameters) {
    const raw = values?.[field.id];
    resolved[field.id] =
      raw !== undefined && Number.isFinite(raw) ? raw : field.defaultValue;
  }
  return resolved;
}

export function applyZeroDoseThreshold(quantity: number, threshold: number): number {
  if (quantity <= threshold) {
    return 0;
  }
  return quantity;
}