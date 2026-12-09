# Proposal: UX-06 — Nutrition program editor data entry safety

## Why

The UX-05 audit of the nutrition program editor found that invalid dosage input fails silently (NPE-02) and that activating the fertilizer name opens the remove flow (NPE-03), which invites accidental data loss. These fixes improve feedback and separate identification from destructive actions without changing domain rules or persistence contracts.

## What Changes

- **NPE-02:** Validate spreadsheet dosage drafts before persistence. Reject non-finite and negative values with inline, accessible errors per cell. Surface persistence failures on the cell when possible. Preserve drafts and focus on failure; allow correction or Escape to restore the last committed amount. Zero and empty input remain valid per existing dosage rules.
- **NPE-03:** Render fertilizer names as non-destructive text. Add an explicit, keyboard-accessible remove control per row that keeps the existing confirmation dialog.

**Out of scope:** Other UX-05 items, nutrient targets, summary panel redesign, bulk edit, reordering, domain calculation changes.

## Capabilities

### Modified Capabilities

- `nutrition-program-editor`: Dosage cell validation feedback and fertilizer row removal affordance.

## Impact

- **Presentation:** `ProgramSpreadsheet.tsx`, `program-spreadsheet-model.ts`, `NutritionProgramDetailPage.tsx`.
- **Tests:** `ProgramSpreadsheet.test.tsx`, `program-spreadsheet-model.test.ts`, `NutritionProgramDetailPage.test.tsx`.
- **OpenSpec:** Delta under `nutrition-program-editor`; archive after approval.