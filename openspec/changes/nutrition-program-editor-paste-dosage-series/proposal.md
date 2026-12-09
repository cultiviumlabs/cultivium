# Proposal: Paste fertilizer dosage series in program spreadsheet

## Why

Users often receive weekly dosage curves as a single line of numbers (from spreadsheets, PDFs, or other programs). Entering twelve values one cell at a time is slow and error-prone. Pasting a space- or tab-separated series into any cell on a fertilizer row should fill that row’s week columns in order.

## What Changes

- **Detect series paste:** When clipboard text contains two or more dosage tokens separated by whitespace (spaces, tabs, or newlines), treat it as a row-wide paste instead of literal text in the focused cell.
- **Map to weeks:** Assign tokens left-to-right to week columns in ascending `sortOrder`, always starting at the **first** week column, regardless of which cell has focus.
- **Length rules:** Extra tokens beyond the number of week columns are ignored. Week columns without a corresponding token are not updated by the paste (they keep their committed amounts, typically **0** for unused weeks).
- **Validation:** Reuse existing dosage rules (finite, zero or greater). Invalid tokens fail the entire paste with feedback; no partial row update.
- **Persistence:** Commit all changed cells for that fertilizer row, then refresh detail once with in-progress feedback.

**Out of scope:** Multi-row / full-grid Excel paste, anchor-at-focused-column paste, comma decimal separators, undo stack, new domain entities or bulk API beyond sequential `reviseApplication`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `nutrition-program-editor`: Paste a whitespace-separated dosage series into a body cell to fill that fertilizer’s week row.

## Impact

- **Presentation:** `program-spreadsheet-model.ts`, `ProgramSpreadsheet.tsx`, `NutritionProgramDetailPage.tsx`.
- **Tests:** `program-spreadsheet-model.test.ts`, `ProgramSpreadsheet.test.tsx`, `NutritionProgramDetailPage.test.tsx`.
- **OpenSpec:** Delta under `nutrition-program-editor`; archive after implementation.