import { DomainError } from "../shared/domain-error";
import { collapseWhitespace, namesMatch, persistChemicalSymbol, symbolsMatch } from "../shared/text";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import {
  type AtomicMassTable,
  lookupAtomicMass,
  STANDARD_ATOMIC_MASSES,
} from "./atomic-mass-table";
import { isNutrientCategory, type NutrientCategory } from "./category";

export const NutrientErrorCode = {
  NAME_REQUIRED: "NUTRIENT_NAME_REQUIRED",
  SYMBOL_REQUIRED: "NUTRIENT_SYMBOL_REQUIRED",
  CATEGORY_INVALID: "NUTRIENT_CATEGORY_INVALID",
  SYMBOL_UNKNOWN: "NUTRIENT_SYMBOL_UNKNOWN",
  SYMBOL_DUPLICATE: "NUTRIENT_SYMBOL_DUPLICATE",
  NAME_DUPLICATE: "NUTRIENT_NAME_DUPLICATE",
  ID_DUPLICATE: "NUTRIENT_ID_DUPLICATE",
  ID_INVALID: "NUTRIENT_ID_INVALID",
  ID_IMMUTABLE: "NUTRIENT_ID_IMMUTABLE",
  SYMBOL_IMMUTABLE: "NUTRIENT_SYMBOL_IMMUTABLE",
  ATOMIC_MASS_IMMUTABLE: "NUTRIENT_ATOMIC_MASS_IMMUTABLE",
  ATOMIC_MASS_INVALID: "NUTRIENT_ATOMIC_MASS_INVALID",
  CREATED_AT_IMMUTABLE: "NUTRIENT_CREATED_AT_IMMUTABLE",
} as const;

export type Nutrient = {
  readonly id: string;
  readonly name: string;
  readonly symbol: string;
  readonly category: NutrientCategory;
  readonly atomicMass: number;
  readonly description?: string;
  readonly isArchived: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CreateNutrientInput = {
  name: string;
  symbol: string;
  category: NutrientCategory;
  description?: string | null;
};

export type UpdateNutrientInput = {
  name?: string;
  category?: NutrientCategory;
  description?: string | null;
  isArchived?: boolean;
};

export type NutrientClock = {
  now: () => Date;
};

export type NutrientIdentity = {
  createId: () => string;
};

export type NutrientDependencies = NutrientClock &
  NutrientIdentity & {
    atomicMassTable: AtomicMassTable;
  };

const defaultDependencies: NutrientDependencies = {
  now: () => new Date(),
  createId: generateUuidV4,
  atomicMassTable: STANDARD_ATOMIC_MASSES,
};

export function resolveNutrientDependencies(
  overrides: Partial<NutrientDependencies> = {},
): NutrientDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function assertValidNutrientRecord(nutrient: Nutrient): void {
  if (!isUuidV4(nutrient.id)) {
    throw new DomainError(
      NutrientErrorCode.ID_INVALID,
      "The nutrient identifier must be a version 4 UUID.",
    );
  }
  if (collapseWhitespace(nutrient.name).length === 0) {
    throw new DomainError(
      NutrientErrorCode.NAME_REQUIRED,
      "Nutrient name is required.",
    );
  }
  if (nutrient.symbol.trim().length === 0) {
    throw new DomainError(
      NutrientErrorCode.SYMBOL_REQUIRED,
      "Chemical symbol is required.",
    );
  }
  if (!isNutrientCategory(nutrient.category)) {
    throw new DomainError(
      NutrientErrorCode.CATEGORY_INVALID,
      "Category must be macronutrient, micronutrient, or beneficial.",
    );
  }
  assertFinitePositiveAtomicMass(nutrient.atomicMass);
}

export function createNutrient(
  input: CreateNutrientInput,
  existing: readonly Nutrient[],
  dependencies: Partial<NutrientDependencies> = {},
): Nutrient {
  const env = resolveNutrientDependencies(dependencies);
  const name = persistNutrientName(input.name);
  const symbol = persistChemicalSymbol(input.symbol);
  const description = persistDescription(input.description);

  if (name.length === 0) {
    throw new DomainError(
      NutrientErrorCode.NAME_REQUIRED,
      "Nutrient name is required.",
    );
  }
  if (symbol.length === 0) {
    throw new DomainError(
      NutrientErrorCode.SYMBOL_REQUIRED,
      "Chemical symbol is required.",
    );
  }
  if (!isNutrientCategory(input.category)) {
    throw new DomainError(
      NutrientErrorCode.CATEGORY_INVALID,
      "Category must be macronutrient, micronutrient, or beneficial.",
    );
  }

  const atomicMass = lookupAtomicMass(symbol, env.atomicMassTable);
  if (atomicMass === undefined) {
    throw new DomainError(
      NutrientErrorCode.SYMBOL_UNKNOWN,
      "Use a valid chemical symbol for an element.",
    );
  }
  assertFinitePositiveAtomicMass(atomicMass);

  const id = env.createId();
  if (!isUuidV4(id)) {
    throw new DomainError(
      NutrientErrorCode.ID_INVALID,
      "The nutrient identifier must be a version 4 UUID.",
    );
  }

  assertUniqueIdentity(existing, { id, name, symbol });

  const timestamp = env.now().toISOString();
  const nutrient: Nutrient = {
    id,
    name,
    symbol,
    category: input.category,
    atomicMass,
    ...(description !== undefined ? { description } : {}),
    isArchived: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  assertValidNutrientRecord(nutrient);
  return nutrient;
}

export function updateNutrient(
  current: Nutrient,
  patch: UpdateNutrientInput,
  existing: readonly Nutrient[],
  dependencies: Partial<NutrientDependencies> = {},
): Nutrient {
  assertValidNutrientRecord(current);
  refuseImmutablePatch(patch);

  const name = patch.name === undefined ? current.name : persistNutrientName(patch.name);
  if (name.length === 0) {
    throw new DomainError(
      NutrientErrorCode.NAME_REQUIRED,
      "Nutrient name is required.",
    );
  }

  const category = patch.category === undefined ? current.category : patch.category;
  if (!isNutrientCategory(category)) {
    throw new DomainError(
      NutrientErrorCode.CATEGORY_INVALID,
      "Category must be macronutrient, micronutrient, or beneficial.",
    );
  }

  const description =
    patch.description === undefined
      ? current.description
      : persistDescription(patch.description);
  const isArchived = patch.isArchived === undefined ? current.isArchived : patch.isArchived;

  const others = existing.filter((nutrient) => nutrient.id !== current.id);
  assertUniqueIdentity(others, { id: current.id, name, symbol: current.symbol });

  const next: Nutrient = {
    id: current.id,
    name,
    symbol: current.symbol,
    category,
    atomicMass: current.atomicMass,
    ...(description !== undefined ? { description } : {}),
    isArchived,
    createdAt: current.createdAt,
    updatedAt: current.updatedAt,
  };

  if (!hasEffectiveChange(current, next)) {
    return current;
  }

  const env = resolveNutrientDependencies(dependencies);
  const updated: Nutrient = {
    ...next,
    updatedAt: env.now().toISOString(),
  };
  assertValidNutrientRecord(updated);
  return updated;
}

function persistNutrientName(raw: string): string {
  return collapseWhitespace(raw);
}

function persistDescription(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const normalized = collapseWhitespace(raw);
  return normalized.length === 0 ? undefined : normalized;
}

function assertFinitePositiveAtomicMass(atomicMass: number): void {
  if (!Number.isFinite(atomicMass) || atomicMass <= 0) {
    throw new DomainError(
      NutrientErrorCode.ATOMIC_MASS_INVALID,
      "Atomic mass must be a finite number greater than zero.",
    );
  }
}

function assertUniqueIdentity(
  existing: readonly Nutrient[],
  candidate: { id: string; name: string; symbol: string },
): void {
  for (const nutrient of existing) {
    if (nutrient.id === candidate.id) {
      throw new DomainError(
        NutrientErrorCode.ID_DUPLICATE,
        "A nutrient with this identifier already exists.",
      );
    }
    if (symbolsMatch(nutrient.symbol, candidate.symbol)) {
      throw new DomainError(
        NutrientErrorCode.SYMBOL_DUPLICATE,
        "A nutrient with this chemical symbol already exists.",
      );
    }
    if (namesMatch(nutrient.name, candidate.name)) {
      throw new DomainError(
        NutrientErrorCode.NAME_DUPLICATE,
        "A nutrient with this name already exists.",
      );
    }
  }
}

function refuseImmutablePatch(patch: UpdateNutrientInput): void {
  const record = patch as Record<string, unknown>;
  if ("id" in record) {
    throw new DomainError(
      NutrientErrorCode.ID_IMMUTABLE,
      "The nutrient identifier cannot be changed after creation.",
    );
  }
  if ("symbol" in record) {
    throw new DomainError(
      NutrientErrorCode.SYMBOL_IMMUTABLE,
      "The chemical symbol cannot be changed after creation.",
    );
  }
  if ("atomicMass" in record) {
    throw new DomainError(
      NutrientErrorCode.ATOMIC_MASS_IMMUTABLE,
      "Atomic mass cannot be changed after creation.",
    );
  }
  if ("createdAt" in record) {
    throw new DomainError(
      NutrientErrorCode.CREATED_AT_IMMUTABLE,
      "The creation date cannot be changed.",
    );
  }
}

function hasEffectiveChange(current: Nutrient, next: Nutrient): boolean {
  return (
    current.name !== next.name ||
    current.category !== next.category ||
    current.description !== next.description ||
    current.isArchived !== next.isArchived
  );
}
