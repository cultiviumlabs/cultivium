import { describe, expect, it } from "vitest";
import {
  isProgramNameDraftSubmittable,
  normalizeProgramDescriptionForApi,
  programNameDraftFieldError,
} from "./program-metadata-form-model";

describe("program-metadata-form-model", () => {
  it("requires a non-empty collapsed name", () => {
    expect(isProgramNameDraftSubmittable("Lettuce")).toBe(true);
    expect(isProgramNameDraftSubmittable("  \t  ")).toBe(false);
    expect(programNameDraftFieldError("   ")).toBe("Program name is required.");
  });

  it("normalizes empty description to null for the API", () => {
    expect(normalizeProgramDescriptionForApi("")).toBe(null);
    expect(normalizeProgramDescriptionForApi("   ")).toBe(null);
    expect(normalizeProgramDescriptionForApi("Greenhouse")).toBe("Greenhouse");
  });
});