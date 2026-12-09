import { DomainError } from "../shared/domain-error";
import { isUuidV4 } from "../shared/uuid";
import { NutritionProgramErrorCode } from "./nutrition-program-error-codes";

export function compareFertilizerNamesForDisplay(leftName: string, rightName: string): number {
  return leftName.localeCompare(rightName);
}

export function assertValidFertilizerDisplayOrderIds(ids: readonly string[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!isUuidV4(id)) {
      throw new DomainError(
        NutritionProgramErrorCode.FERTILIZER_DISPLAY_ORDER_INVALID,
        "Fertilizer display order ids must be UUID v4 values.",
      );
    }
    if (seen.has(id)) {
      throw new DomainError(
        NutritionProgramErrorCode.FERTILIZER_DISPLAY_ORDER_DUPLICATE,
        "Fertilizer display order must not contain duplicate fertilizer ids.",
      );
    }
    seen.add(id);
  }
}

export function normalizeFertilizerDisplayOrderIds(
  ids: readonly string[] | undefined,
): readonly string[] | undefined {
  if (ids === undefined || ids.length === 0) {
    return undefined;
  }
  assertValidFertilizerDisplayOrderIds(ids);
  return [...ids];
}

function buildDisplayOrderIndex(savedOrderIds: readonly string[] | undefined): ReadonlyMap<string, number> {
  const map = new Map<string, number>();
  if (savedOrderIds === undefined) {
    return map;
  }
  savedOrderIds.forEach((id, index) => map.set(id, index));
  return map;
}

export function compareFertilizerIdsForProgramDisplay(
  leftFertilizerId: string,
  rightFertilizerId: string,
  nameByFertilizerId: ReadonlyMap<string, string>,
  savedOrderIndex: ReadonlyMap<string, number>,
): number {
  const leftSaved = savedOrderIndex.get(leftFertilizerId);
  const rightSaved = savedOrderIndex.get(rightFertilizerId);
  const leftInOrder = leftSaved !== undefined;
  const rightInOrder = rightSaved !== undefined;
  if (leftInOrder && rightInOrder) {
    return leftSaved - rightSaved;
  }
  if (leftInOrder) {
    return -1;
  }
  if (rightInOrder) {
    return 1;
  }
  const leftName = nameByFertilizerId.get(leftFertilizerId) ?? "";
  const rightName = nameByFertilizerId.get(rightFertilizerId) ?? "";
  return compareFertilizerNamesForDisplay(leftName, rightName);
}

export function sortFertilizerIdsForProgramDisplay(
  planFertilizerIds: readonly string[],
  nameByFertilizerId: ReadonlyMap<string, string>,
  savedOrderIds: readonly string[] | undefined,
): readonly string[] {
  const savedOrderIndex = buildDisplayOrderIndex(savedOrderIds);
  return [...planFertilizerIds].sort((left, right) =>
    compareFertilizerIdsForProgramDisplay(left, right, nameByFertilizerId, savedOrderIndex),
  );
}

export function sanitizeFertilizerDisplayOrderIdsForCatalog(
  ids: readonly string[] | undefined,
  knownFertilizerIds: ReadonlySet<string>,
): readonly string[] | undefined {
  if (ids === undefined) {
    return undefined;
  }
  const filtered = ids.filter((id) => knownFertilizerIds.has(id));
  return filtered.length === 0 ? undefined : filtered;
}