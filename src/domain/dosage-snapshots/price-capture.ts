export type PriceCaptureAbsent = {
  readonly status: "ABSENT";
};

import { isPackageContentUnit, type PackageContentUnit } from "../fertilizer-prices/package-content-unit";

export type { PackageContentUnit };

export type PriceCapturePresent = {
  readonly status: "PRESENT";
  readonly monetaryAmount: number;
  readonly currencyCode: string;
  readonly packageContent: number;
  readonly packageContentUnit: PackageContentUnit;
  readonly effectiveDate: string;
};

export type PriceCapture = PriceCaptureAbsent | PriceCapturePresent;

export { isPackageContentUnit };

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isCivilDateString(value: string): boolean {
  if (!CIVIL_DATE_PATTERN.test(value)) {
    return false;
  }
  const parts = value.split("-").map((part) => Number(part));
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function assertValidPriceCapture(capture: PriceCapture): void {
  if (capture.status === "ABSENT") {
    return;
  }
  if (
    !Number.isFinite(capture.monetaryAmount) ||
    capture.monetaryAmount <= 0 ||
    !Number.isFinite(capture.packageContent) ||
    capture.packageContent <= 0
  ) {
    throw new Error("Invalid monetary or package content in price capture.");
  }
  if (!isPackageContentUnit(capture.packageContentUnit)) {
    throw new Error("Invalid package content unit in price capture.");
  }
  if (!isCivilDateString(capture.effectiveDate)) {
    throw new Error("Invalid effective date in price capture.");
  }
}