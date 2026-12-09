/**
 * Presentation-only numeric formatting. Domain and application layers must not round
 * intermediate calculation results.
 */
export type FormatDisplayNumberOptions = {
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly locale?: string;
  readonly useGrouping?: boolean;
};

export function formatDisplayNumber(
  value: number,
  options: FormatDisplayNumberOptions = {},
): string {
  const {
    minimumFractionDigits = 0,
    maximumFractionDigits = 6,
    locale = "en-US",
    useGrouping = true,
  } = options;

  return new Intl.NumberFormat(locale, {
    minimumFractionDigits,
    maximumFractionDigits,
    useGrouping,
  }).format(value);
}

/** Currency amounts in the UI: always two decimal places. */
export function formatDisplayCurrency(value: number): string {
  return formatDisplayNumber(value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Spreadsheet and dosage labels: at most one decimal; integers and trailing
 * zeros in the fractional part are omitted (e.g. 10, 5.5).
 */
export function formatDosageQuantity(value: number): string {
  return formatDisplayNumber(value, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
    useGrouping: false,
  });
}