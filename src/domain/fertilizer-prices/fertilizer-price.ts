import { DomainError } from "../shared/domain-error";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import { isPackageContentUnit, type PackageContentUnit } from "./package-content-unit";
import { compareCivilDates, isCivilDateString } from "./civil-date";
import { FertilizerPriceErrorCode } from "./fertilizer-price-error-codes";
import { normalizeCurrencyCode } from "./currency-code";

export type FertilizerPrice = {
  readonly id: string;
  readonly fertilizerId: string;
  readonly monetaryAmount: number;
  readonly currencyCode: string;
  readonly packageContent: number;
  readonly packageContentUnit: PackageContentUnit;
  readonly effectiveDate: string;
  readonly store?: string;
  readonly createdAt: string;
};

export type CreateFertilizerPriceInput = {
  fertilizerId: string;
  monetaryAmount: number;
  currencyCode: string;
  packageContent: number;
  packageContentUnit: PackageContentUnit | string;
  effectiveDate: string;
  store?: string | null;
};

export type FertilizerPriceClock = {
  now: () => Date;
};

export type FertilizerPriceIdentity = {
  createId: () => string;
};

export type FertilizerPriceDependencies = FertilizerPriceClock & FertilizerPriceIdentity;

const defaultDependencies: FertilizerPriceDependencies = {
  now: () => new Date(),
  createId: generateUuidV4,
};

export function resolveFertilizerPriceDependencies(
  overrides: Partial<FertilizerPriceDependencies> = {},
): FertilizerPriceDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function assertValidFertilizerPriceRecord(price: FertilizerPrice): void {
  if (!isUuidV4(price.id)) {
    throw new DomainError(FertilizerPriceErrorCode.ID_INVALID, "Fertilizer price id must be UUID v4.");
  }
  if (!isUuidV4(price.fertilizerId)) {
    throw new DomainError(
      FertilizerPriceErrorCode.FERTILIZER_ID_INVALID,
      "Fertilizer price fertilizer id must be UUID v4.",
    );
  }
  if (!Number.isFinite(price.monetaryAmount) || price.monetaryAmount <= 0) {
    throw new DomainError(
      FertilizerPriceErrorCode.MONETARY_AMOUNT_INVALID,
      "Fertilizer price monetary amount must be finite and positive.",
    );
  }
  if (normalizeCurrencyCode(price.currencyCode) !== price.currencyCode) {
    throw new DomainError(
      FertilizerPriceErrorCode.CURRENCY_INVALID,
      "Fertilizer price currency code must be a valid ISO 4217 code.",
    );
  }
  if (!Number.isFinite(price.packageContent) || price.packageContent <= 0) {
    throw new DomainError(
      FertilizerPriceErrorCode.PACKAGE_CONTENT_INVALID,
      "Fertilizer package content must be finite and positive.",
    );
  }
  if (!isPackageContentUnit(price.packageContentUnit)) {
    throw new DomainError(
      FertilizerPriceErrorCode.PACKAGE_UNIT_INVALID,
      "Fertilizer package content unit is invalid.",
    );
  }
  if (!isCivilDateString(price.effectiveDate)) {
    throw new DomainError(
      FertilizerPriceErrorCode.EFFECTIVE_DATE_INVALID,
      "Fertilizer price effective date must be YYYY-MM-DD.",
    );
  }
}

export function createFertilizerPrice(
  input: CreateFertilizerPriceInput,
  dependencies: Partial<FertilizerPriceDependencies> = {},
): FertilizerPrice {
  const env = resolveFertilizerPriceDependencies(dependencies);
  const currencyCode = normalizeCurrencyCode(input.currencyCode);
  if (currencyCode === undefined) {
    throw new DomainError(
      FertilizerPriceErrorCode.CURRENCY_INVALID,
      "Fertilizer price currency code must be a valid ISO 4217 code.",
    );
  }
  if (typeof input.packageContentUnit !== "string" || !isPackageContentUnit(input.packageContentUnit)) {
    throw new DomainError(
      FertilizerPriceErrorCode.PACKAGE_UNIT_INVALID,
      "Fertilizer package content unit is invalid.",
    );
  }
  const store = persistOptionalStoreLabel(input.store);
  const price: FertilizerPrice = {
    id: env.createId(),
    fertilizerId: input.fertilizerId,
    monetaryAmount: input.monetaryAmount,
    currencyCode,
    packageContent: input.packageContent,
    packageContentUnit: input.packageContentUnit,
    effectiveDate: input.effectiveDate,
    ...(store !== undefined ? { store } : {}),
    createdAt: env.now().toISOString(),
  };
  assertValidFertilizerPriceRecord(price);
  return price;
}

function persistOptionalStoreLabel(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const normalized = raw.trim();
  return normalized.length === 0 ? undefined : normalized;
}

export function resolveVigentePriceOnDate(
  prices: readonly FertilizerPrice[],
  fertilizerId: string,
  civilDate: string,
): FertilizerPrice | undefined {
  const eligible = prices
    .filter(
      (price) =>
        price.fertilizerId === fertilizerId && compareCivilDates(price.effectiveDate, civilDate) <= 0,
    )
    .sort((left, right) => {
      const byEffectiveDate = compareCivilDates(right.effectiveDate, left.effectiveDate);
      if (byEffectiveDate !== 0) {
        return byEffectiveDate;
      }
      return right.createdAt.localeCompare(left.createdAt);
    });
  return eligible[0];
}