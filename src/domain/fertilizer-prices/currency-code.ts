const ISO_4217 = new Set([
  "BRL",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "CHF",
  "CNY",
  "MXN",
  "ARS",
  "CLP",
  "COP",
  "PEN",
  "UYU",
]);

export const SUPPORTED_CURRENCY_CODES = [...ISO_4217].sort() as readonly string[];

export function isIso4217CurrencyCode(code: string): boolean {
  return ISO_4217.has(code);
}

export function normalizeCurrencyCode(code: string): string | undefined {
  if (code.length !== 3) {
    return undefined;
  }
  const upper = code.toUpperCase();
  return isIso4217CurrencyCode(upper) ? upper : undefined;
}