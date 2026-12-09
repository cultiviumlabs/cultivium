import { DomainError } from "../shared/domain-error";
import { collapseWhitespace } from "../shared/text";
import { generateUuidV4, isUuidV4 } from "../shared/uuid";
import { WeekErrorCode } from "./nutrition-program-error-codes";

export const MIGRATION_WEEK_LABEL = "Week 1";

export type Week = {
  readonly id: string;
  readonly programId: string;
  readonly sortOrder: number;
  readonly label: string;
};

export type CreateWeekInput = {
  programId: string;
  sortOrder: number;
  label: string;
};

export type WeekIdentity = { createId: () => string };

const defaultIdentity: WeekIdentity = { createId: generateUuidV4 };

function resolveWeekIdentity(identity: Partial<WeekIdentity>): WeekIdentity {
  return { createId: identity.createId ?? defaultIdentity.createId };
}

export function createWeek(input: CreateWeekInput, identity: Partial<WeekIdentity> = {}): Week {
  const resolved = resolveWeekIdentity(identity);
  if (!isUuidV4(input.programId)) {
    throw new DomainError(WeekErrorCode.PROGRAM_ID_INVALID, "Week program id must be UUID v4.");
  }
  if (!Number.isInteger(input.sortOrder)) {
    throw new DomainError(WeekErrorCode.SORT_ORDER_INVALID, "Week sort order must be an integer.");
  }
  const label = collapseWhitespace(input.label);
  if (label.length === 0) {
    throw new DomainError(WeekErrorCode.LABEL_REQUIRED, "Week label is required.");
  }

  const week: Week = {
    id: resolved.createId(),
    programId: input.programId,
    sortOrder: input.sortOrder,
    label,
  };
  assertValidWeekRecord(week);
  return week;
}

export function updateWeekLabel(week: Week, label: string): Week {
  const normalized = collapseWhitespace(label);
  if (normalized.length === 0) {
    throw new DomainError(WeekErrorCode.LABEL_REQUIRED, "Week label is required.");
  }
  const updated: Week = { ...week, label: normalized };
  assertValidWeekRecord(updated);
  return updated;
}

export function assertValidWeekRecord(week: Week): void {
  if (!isUuidV4(week.id)) {
    throw new DomainError(WeekErrorCode.ID_INVALID, "Week id must be UUID v4.");
  }
  if (!isUuidV4(week.programId)) {
    throw new DomainError(WeekErrorCode.PROGRAM_ID_INVALID, "Week program id must be UUID v4.");
  }
  if (!Number.isInteger(week.sortOrder)) {
    throw new DomainError(WeekErrorCode.SORT_ORDER_INVALID, "Week sort order must be an integer.");
  }
  if (collapseWhitespace(week.label).length === 0) {
    throw new DomainError(WeekErrorCode.LABEL_REQUIRED, "Week label is required.");
  }
}

export function assertUniqueSortOrderInProgram(
  programId: string,
  sortOrder: number,
  weeks: readonly Week[],
  excludeWeekId?: string,
): void {
  const conflict = weeks.some(
    (week) =>
      week.programId === programId &&
      week.sortOrder === sortOrder &&
      week.id !== excludeWeekId,
  );
  if (conflict) {
    throw new DomainError(
      WeekErrorCode.SORT_ORDER_DUPLICATE,
      "Week sort order must be unique within the program.",
    );
  }
}