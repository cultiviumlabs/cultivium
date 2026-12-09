import { DomainError } from "../shared/domain-error";
import { collapseWhitespace } from "../shared/text";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import {
  isReferenceVolumeUnit,
  type ReferenceVolumeUnit,
} from "../dosage-units/reference-volume-unit";
import { normalizeFertilizerDisplayOrderIds, assertValidFertilizerDisplayOrderIds } from "./fertilizer-display-order";
import { NutritionProgramErrorCode } from "./nutrition-program-error-codes";
import {
  DEFAULT_PROGRAM_REFERENCE_VOLUME,
  DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT,
} from "./program-defaults";

export type NutritionProgram = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly referenceVolume: number;
  readonly referenceVolumeUnit: ReferenceVolumeUnit;
  readonly fertilizerDisplayOrderIds?: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CreateNutritionProgramInput = {
  id?: string;
  name: string;
  description?: string | null;
  referenceVolume?: number;
  referenceVolumeUnit?: ReferenceVolumeUnit | string;
  fertilizerDisplayOrderIds?: readonly string[];
  createdAt?: string;
  updatedAt?: string;
};

export type UpdateNutritionProgramInput = {
  name?: string;
  description?: string | null;
  referenceVolume?: number;
  referenceVolumeUnit?: ReferenceVolumeUnit | string;
};

export type NutritionProgramClock = { now: () => Date };
export type NutritionProgramIdentity = { createId: () => string };
export type NutritionProgramDependencies = NutritionProgramClock & NutritionProgramIdentity;

const defaultDependencies: NutritionProgramDependencies = {
  now: () => new Date(),
  createId: generateUuidV4,
};

export function resolveNutritionProgramDependencies(
  overrides: Partial<NutritionProgramDependencies> = {},
): NutritionProgramDependencies {
  return { ...defaultDependencies, ...overrides };
}

export function assertValidNutritionProgramRecord(program: NutritionProgram): void {
  if (!isUuidV4(program.id)) {
    throw new DomainError(NutritionProgramErrorCode.ID_INVALID, "Nutrition program id must be UUID v4.");
  }
  if (collapseWhitespace(program.name).length === 0) {
    throw new DomainError(NutritionProgramErrorCode.NAME_REQUIRED, "Nutrition program name is required.");
  }
  if (!Number.isFinite(program.referenceVolume) || program.referenceVolume <= 0) {
    throw new DomainError(
      NutritionProgramErrorCode.REFERENCE_VOLUME_INVALID,
      "Nutrition program reference volume must be finite and positive.",
    );
  }
  if (!isReferenceVolumeUnit(program.referenceVolumeUnit)) {
    throw new DomainError(
      NutritionProgramErrorCode.REFERENCE_VOLUME_UNIT_INVALID,
      "Nutrition program reference volume unit must be L.",
    );
  }
  if (program.fertilizerDisplayOrderIds !== undefined) {
    assertValidFertilizerDisplayOrderIds(program.fertilizerDisplayOrderIds);
  }
}

function fertilizerDisplayOrderIdsEqual(
  left: readonly string[] | undefined,
  right: readonly string[] | undefined,
): boolean {
  if (left === undefined && right === undefined) {
    return true;
  }
  if (left === undefined || right === undefined || left.length !== right.length) {
    return false;
  }
  return left.every((id, index) => id === right[index]);
}

export function createNutritionProgram(
  input: CreateNutritionProgramInput,
  dependencies: Partial<NutritionProgramDependencies> = {},
): NutritionProgram {
  const env = resolveNutritionProgramDependencies(dependencies);
  const name = collapseWhitespace(input.name);
  if (name.length === 0) {
    throw new DomainError(NutritionProgramErrorCode.NAME_REQUIRED, "Nutrition program name is required.");
  }

  const id = input.id ?? env.createId();
  if (!isUuidV4(id)) {
    throw new DomainError(NutritionProgramErrorCode.ID_INVALID, "Nutrition program id must be UUID v4.");
  }

  const description =
    input.description === null || input.description === undefined
      ? undefined
      : collapseWhitespace(input.description) || undefined;

  const referenceVolume = input.referenceVolume ?? DEFAULT_PROGRAM_REFERENCE_VOLUME;
  const referenceVolumeUnit =
    input.referenceVolumeUnit === undefined
      ? DEFAULT_PROGRAM_REFERENCE_VOLUME_UNIT
      : parseReferenceVolumeUnit(input.referenceVolumeUnit);

  const fertilizerDisplayOrderIds = normalizeFertilizerDisplayOrderIds(input.fertilizerDisplayOrderIds);

  const timestamp = input.createdAt ?? env.now().toISOString();
  const program: NutritionProgram = {
    id,
    name,
    ...(description !== undefined ? { description } : {}),
    referenceVolume,
    referenceVolumeUnit,
    ...(fertilizerDisplayOrderIds !== undefined ? { fertilizerDisplayOrderIds } : {}),
    createdAt: timestamp,
    updatedAt: input.updatedAt ?? timestamp,
  };
  assertValidNutritionProgramRecord(program);
  return program;
}

export function updateNutritionProgram(
  current: NutritionProgram,
  patch: UpdateNutritionProgramInput,
  dependencies: Partial<NutritionProgramDependencies> = {},
): NutritionProgram {
  assertValidNutritionProgramRecord(current);
  const name = patch.name === undefined ? current.name : collapseWhitespace(patch.name);
  if (name.length === 0) {
    throw new DomainError(NutritionProgramErrorCode.NAME_REQUIRED, "Nutrition program name is required.");
  }
  const description =
    patch.description === undefined
      ? current.description
      : patch.description === null
        ? undefined
        : collapseWhitespace(patch.description) || undefined;

  const referenceVolume =
    patch.referenceVolume === undefined ? current.referenceVolume : patch.referenceVolume;
  const referenceVolumeUnit =
    patch.referenceVolumeUnit === undefined
      ? current.referenceVolumeUnit
      : parseReferenceVolumeUnit(patch.referenceVolumeUnit);

  const next: NutritionProgram = {
    id: current.id,
    name,
    ...(description !== undefined ? { description } : {}),
    referenceVolume,
    referenceVolumeUnit,
    createdAt: current.createdAt,
    updatedAt: current.updatedAt,
  };

  if (
    next.name === current.name &&
    next.description === current.description &&
    next.referenceVolume === current.referenceVolume &&
    next.referenceVolumeUnit === current.referenceVolumeUnit
  ) {
    return current;
  }

  assertValidNutritionProgramRecord(next);
  const env = resolveNutritionProgramDependencies(dependencies);
  return {
    ...next,
    updatedAt: env.now().toISOString(),
  };
}

function parseReferenceVolumeUnit(value: ReferenceVolumeUnit | string): ReferenceVolumeUnit {
  if (typeof value !== "string" || !isReferenceVolumeUnit(value)) {
    throw new DomainError(
      NutritionProgramErrorCode.REFERENCE_VOLUME_UNIT_INVALID,
      "Nutrition program reference volume unit must be L.",
    );
  }
  return value;
}

export function updateNutritionProgramFertilizerDisplayOrder(
  current: NutritionProgram,
  fertilizerDisplayOrderIds: readonly string[],
  dependencies: Partial<NutritionProgramDependencies> = {},
): NutritionProgram {
  assertValidNutritionProgramRecord(current);
  const normalized = normalizeFertilizerDisplayOrderIds(fertilizerDisplayOrderIds);
  if (fertilizerDisplayOrderIdsEqual(normalized, current.fertilizerDisplayOrderIds)) {
    return current;
  }

  const { fertilizerDisplayOrderIds: _prev, ...base } = current;
  const next: NutritionProgram = {
    ...base,
    ...(normalized !== undefined ? { fertilizerDisplayOrderIds: normalized } : {}),
  };

  assertValidNutritionProgramRecord(next);
  const env = resolveNutritionProgramDependencies(dependencies);
  return { ...next, updatedAt: env.now().toISOString() };
}