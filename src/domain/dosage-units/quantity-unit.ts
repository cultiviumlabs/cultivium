export const QUANTITY_UNITS = ["G", "ML"] as const;

export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export function isQuantityUnit(value: string): value is QuantityUnit {
  return (QUANTITY_UNITS as readonly string[]).includes(value);
}