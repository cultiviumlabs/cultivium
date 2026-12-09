import type { ReferenceVolumeUnit } from "../dosage-units/reference-volume-unit";

export const DEFAULT_PROGRAM_REFERENCE_VOLUME = 100;
export const DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT: ReferenceVolumeUnit = "L";
export const DEFAULT_PROGRAM_WEEK_COUNT = 12;

export function defaultWeekLabel(sortOrder: number): string {
  return `Week ${sortOrder}`;
}