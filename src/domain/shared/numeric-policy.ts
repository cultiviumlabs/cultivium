/**
 * IEEE-754 double precision for internal numeric values.
 * Round only in the presentation layer; compare with tolerance in tests.
 */
export const NUMERIC_TOLERANCE = 1e-9;

export function numbersAreClose(
  actual: number,
  expected: number,
  tolerance: number = NUMERIC_TOLERANCE,
): boolean {
  return Math.abs(actual - expected) < tolerance;
}