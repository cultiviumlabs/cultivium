import { describe, expect, it } from "vitest";
import { DomainError } from "../shared/domain-error";
import {
  assertValidFertilizerDisplayOrderIds,
  sanitizeFertilizerDisplayOrderIdsForCatalog,
  sortFertilizerIdsForProgramDisplay,
} from "./fertilizer-display-order";

const FERT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FERT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const FERT_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("fertilizer display order", () => {
  it("sorts by name when no saved order", () => {
    const names = new Map([
      [FERT_B, "Beta mix"],
      [FERT_A, "Alpha mix"],
    ]);
    expect(sortFertilizerIdsForProgramDisplay([FERT_B, FERT_A], names, undefined)).toEqual([
      FERT_A,
      FERT_B,
    ]);
  });

  it("applies saved order for plan fertilizers", () => {
    const names = new Map([
      [FERT_A, "Alpha"],
      [FERT_B, "Beta"],
    ]);
    expect(sortFertilizerIdsForProgramDisplay([FERT_A, FERT_B], names, [FERT_B, FERT_A])).toEqual([
      FERT_B,
      FERT_A,
    ]);
  });

  it("places unordered plan fertilizers after saved ones by name", () => {
    const names = new Map([
      [FERT_A, "A"],
      [FERT_B, "B"],
      [FERT_C, "C"],
    ]);
    expect(sortFertilizerIdsForProgramDisplay([FERT_C, FERT_B, FERT_A], names, [FERT_A])).toEqual([
      FERT_A,
      FERT_B,
      FERT_C,
    ]);
  });

  it("rejects duplicate ids", () => {
    expect(() => assertValidFertilizerDisplayOrderIds([FERT_A, FERT_A])).toThrow(DomainError);
  });

  it("sanitizes unknown fertilizer ids on import", () => {
    const known = new Set([FERT_A]);
    expect(sanitizeFertilizerDisplayOrderIdsForCatalog([FERT_A, FERT_B], known)).toEqual([FERT_A]);
  });
});