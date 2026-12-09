export const REFERENCE_VOLUME_UNITS = ["L"] as const;

export type ReferenceVolumeUnit = (typeof REFERENCE_VOLUME_UNITS)[number];

export function isReferenceVolumeUnit(value: string): value is ReferenceVolumeUnit {
  return (REFERENCE_VOLUME_UNITS as readonly string[]).includes(value);
}