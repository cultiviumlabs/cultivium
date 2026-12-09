import { collapseWhitespace } from "../../domain/shared/text";

export function isProgramNameDraftSubmittable(nameDraft: string): boolean {
  return collapseWhitespace(nameDraft).length > 0;
}

export function programNameDraftFieldError(nameDraft: string): string | null {
  if (isProgramNameDraftSubmittable(nameDraft)) {
    return null;
  }
  return "Program name is required.";
}

/** Same normalization as the New program dialog before calling create. */
export function normalizeProgramDescriptionForApi(descriptionDraft: string): string | null {
  return descriptionDraft.trim().length === 0 ? null : descriptionDraft;
}