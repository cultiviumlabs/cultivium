export const FERTILIZER_PHYSICAL_PROPERTIES_STATUSES = [
  "COMPLETE",
  "NEEDS_REGISTRATION",
] as const;

export type FertilizerPhysicalPropertiesStatus =
  (typeof FERTILIZER_PHYSICAL_PROPERTIES_STATUSES)[number];

export function isFertilizerPhysicalPropertiesStatus(
  value: string,
): value is FertilizerPhysicalPropertiesStatus {
  return (FERTILIZER_PHYSICAL_PROPERTIES_STATUSES as readonly string[]).includes(value);
}