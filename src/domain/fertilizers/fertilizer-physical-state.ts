export const FERTILIZER_PHYSICAL_STATES = ["SOLID", "LIQUID"] as const;

export type FertilizerPhysicalState = (typeof FERTILIZER_PHYSICAL_STATES)[number];

export function isFertilizerPhysicalState(value: string): value is FertilizerPhysicalState {
  return (FERTILIZER_PHYSICAL_STATES as readonly string[]).includes(value);
}