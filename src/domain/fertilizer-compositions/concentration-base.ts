export const CONCENTRATION_BASES = [
  "PERCENT_MASS_MASS",
  "PERCENT_MASS_VOLUME",
  "G_PER_L",
  "MG_PER_L",
] as const;

export type ConcentrationBase = (typeof CONCENTRATION_BASES)[number];

export function isConcentrationBase(value: string): value is ConcentrationBase {
  return (CONCENTRATION_BASES as readonly string[]).includes(value);
}

export function isMassMassBase(base: ConcentrationBase): boolean {
  return base === "PERCENT_MASS_MASS";
}

export function isMassVolumeBase(base: ConcentrationBase): boolean {
  return base !== "PERCENT_MASS_MASS";
}