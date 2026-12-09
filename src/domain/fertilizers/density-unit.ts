export const DENSITY_UNITS = ["KG_PER_L", "G_PER_ML", "G_PER_L"] as const;

export type DensityUnit = (typeof DENSITY_UNITS)[number];

export function isDensityUnit(value: string): value is DensityUnit {
  return (DENSITY_UNITS as readonly string[]).includes(value);
}