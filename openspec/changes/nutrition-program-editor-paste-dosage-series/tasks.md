# Tasks: Paste fertilizer dosage series

## 1. Model and parser

- [x] 1.1 Add `parseDosageSeriesPaste` in `program-spreadsheet-model.ts` per design (multi-token series only) and cover success, truncate, reject invalid, and single-token fallback via `program-spreadsheet-model.test.ts`.

## 2. Grid paste handling

- [x] 2.1 Wire `onPaste` on `SpreadsheetCellInput` to call series parser and `preventDefault` when a series is recognized; otherwise native paste.
- [x] 2.2 Pass row context and `onPasteDosageSeries` from `ProgramSpreadsheet` with unit tests in `ProgramSpreadsheet.test.tsx` for paste filling multiple cells without persisting (mock callback).

## 3. Page persistence

- [x] 3.1 Implement `handlePasteDosageSeries` in `NutritionProgramDetailPage.tsx` (sequential `reviseApplication`, skip unchanged, one silent reload, loading state, focused-cell errors).
- [x] 3.2 Add integration tests in `NutritionProgramDetailPage.test.tsx` for 12-value paste, extra tokens ignored, invalid series all-or-nothing.

## 4. Verification

- [x] 4.1 Run `npx tsc --noEmit`, `npm test`, and `npm run build` with all passing.
- [x] 4.2 Run `openspec validate nutrition-program-editor-paste-dosage-series --strict` and fix any issues.

## Workflow follow-up

- Archive the change after review and merge.