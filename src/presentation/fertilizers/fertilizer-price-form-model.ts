import { isCivilDateString } from "../../domain/fertilizer-prices/civil-date";
import { normalizeCurrencyCode } from "../../domain/fertilizer-prices/currency-code";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import {
  isPackageContentUnit,
  type PackageContentUnit,
} from "../../domain/fertilizer-prices/package-content-unit";
import type { FertilizerPhysicalState } from "../../domain/fertilizers/fertilizer-physical-state";

export const PACKAGE_CONTENT_UNIT_LABELS: Record<PackageContentUnit, string> = {
  G: "g",
  KG: "kg",
  ML: "mL",
  L: "L",
};

export const PACKAGE_CONTENT_UNIT_CHOICES: readonly PackageContentUnit[] = [
  "G",
  "KG",
  "ML",
  "L",
];

export type FertilizerPriceFormState = {
  monetaryAmount: string;
  currencyCode: string;
  packageContent: string;
  packageContentUnit: PackageContentUnit | "";
  effectiveDate: string;
  store: string;
};

export type FertilizerPriceFieldErrors = {
  monetaryAmount?: string;
  currencyCode?: string;
  packageContent?: string;
  packageContentUnit?: string;
  effectiveDate?: string;
};

export function todayLocalCivilDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function defaultPricePackageContentUnit(
  physicalState: FertilizerPhysicalState = "SOLID",
): PackageContentUnit {
  return physicalState === "LIQUID" ? "L" : "KG";
}

export function emptyFertilizerPriceFormState(
  physicalState: FertilizerPhysicalState = "SOLID",
): FertilizerPriceFormState {
  return {
    monetaryAmount: "",
    currencyCode: "BRL",
    packageContent: "1",
    packageContentUnit: defaultPricePackageContentUnit(physicalState),
    effectiveDate: todayLocalCivilDate(),
    store: "",
  };
}

export function validateFertilizerPriceForm(
  form: FertilizerPriceFormState,
): FertilizerPriceFieldErrors {
  const errors: FertilizerPriceFieldErrors = {};

  const monetaryAmount = Number(form.monetaryAmount.trim().replace(",", "."));
  if (!Number.isFinite(monetaryAmount) || monetaryAmount <= 0) {
    errors.monetaryAmount = "Enter a price greater than zero.";
  }

  const currencyCode = normalizeCurrencyCode(form.currencyCode.trim());
  if (currencyCode === undefined) {
    errors.currencyCode = "Use a valid three-letter currency code (for example BRL).";
  }

  const packageContent = Number(form.packageContent.trim().replace(",", "."));
  if (!Number.isFinite(packageContent) || packageContent <= 0) {
    errors.packageContent = "Enter package content greater than zero.";
  }

  if (form.packageContentUnit === "" || !isPackageContentUnit(form.packageContentUnit)) {
    errors.packageContentUnit = "Select a package unit.";
  }

  if (!isCivilDateString(form.effectiveDate.trim())) {
    errors.effectiveDate = "Use a valid date (YYYY-MM-DD).";
  }

  return errors;
}

export function buildRegisterFertilizerPriceInput(
  fertilizerId: string,
  form: FertilizerPriceFormState,
): {
  fertilizerId: string;
  monetaryAmount: number;
  currencyCode: string;
  packageContent: number;
  packageContentUnit: PackageContentUnit;
  effectiveDate: string;
  store: string | null;
} {
  const currencyCode = normalizeCurrencyCode(form.currencyCode.trim());
  if (currencyCode === undefined || form.packageContentUnit === "") {
    throw new Error("Invalid fertilizer price form.");
  }
  return {
    fertilizerId,
    monetaryAmount: Number(form.monetaryAmount.trim().replace(",", ".")),
    currencyCode,
    packageContent: Number(form.packageContent.trim().replace(",", ".")),
    packageContentUnit: form.packageContentUnit,
    effectiveDate: form.effectiveDate.trim(),
    store: form.store.trim().length === 0 ? null : form.store.trim(),
  };
}

export function formatFertilizerPriceRecord(price: FertilizerPrice): string {
  const amount = price.monetaryAmount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const packageLabel = PACKAGE_CONTENT_UNIT_LABELS[price.packageContentUnit];
  const storeSuffix = price.store !== undefined ? ` · ${price.store}` : "";
  return `${amount} ${price.currencyCode} per ${price.packageContent} ${packageLabel} · effective ${price.effectiveDate}${storeSuffix}`;
}