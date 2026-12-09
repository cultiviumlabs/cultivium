# Design: Refine program editor header actions

## Context

`NutritionProgramDetailPage` renders `ProgramSpreadsheet` and, above it, two button rows: one **Remove {week}** per week and one **Remove {fertilizer}** per plan row. Week removal already uses `ConfirmActionDialog` and `nutritionPrograms.removeWeek`. Fertilizer removal uses `nutritionPrograms.removeFertilizer`. There is **no** use case to update a week `label`; `WeekRepository` only supports `findById`, `listByProgram`, `insert`, and `remove`.

See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**

- Move week delete and label edit into a dialog opened from the week column header cell.
- Move fertilizer delete into a confirmation dialog opened from the clickable fertilizer name in the sticky first column.
- Remove the extraneous button rows above the grid.
- Smaller week header typography via MUI `sx` / `variant` on header cells.
- Add `updateProgramWeekLabel` use case and `WeekRepository.update` with domain validation (`createWeek` / week rules for non-empty label).

**Non-Goals:**

- Changing add-week or add-fertilizer flows, cell editing, or reference volume UI.
- Portuguese UI copy; keep English strings consistent with the rest of the app (`Delete week`, `Remove fertilizer`, etc.).
- Exposing `sortOrder` or drag-to-reorder columns.

## Decisions

1. **Week dialog = single `Dialog` with label field + actions**  
   - Primary: **Save** (outlined or contained) persists label via new use case.  
   - Secondary destructive: **Delete week** opens nested confirm or uses `ConfirmActionDialog` after closing the edit dialog (prefer reusing `ConfirmActionDialog` with existing remove-week copy).  
   - **Cancel** dismisses without save.  
   - *Alternative:* Popover on header — rejected; editing label needs labeled field and destructive action needs clearer separation.

2. **`ProgramSpreadsheet` owns header/row click UI; page owns dialogs and API calls**  
   Pass callbacks: `onWeekHeaderClick(weekId, label)`, `onFertilizerNameClick(fertilizerId, name)`. Page keeps dialog state (mirrors existing `removeWeekTarget` / `removeFertilizerTarget` patterns).  
   - *Alternative:* All state inside spreadsheet — rejected to keep API wiring in the page.

3. **Clickable headers use `Button` `variant="text"` or `IconButton`-free text button inside `TableCell`**  
   `TableCell` `component="th"` with `Button` full width, `aria-label` including week label, focus ring for WCAG. Fertilizer name: `Button` with `color="inherit"`, underline on hover.

4. **Week label update use case**  
   `updateProgramWeekLabelUseCase(programId, weekId, label)` loads program + week, validates label (domain `createWeek` validation or shared helper), `weekRepository.update(week)`. IndexedDB: `put` on week store. Wire through `create-nutrition-program-api.ts` and test helpers.

5. **Header font size**  
   Week headers: `Typography` `variant="caption"` or `fontSize: "0.75rem"` with `fontWeight: 600` inside header button. Fertilizer column header unchanged.

## Risks / Trade-offs

- **[Risk] Accidental week open while scrolling** → Use click on dedicated button area, not double-click on whole table; stop propagation on cell inputs only (headers separate).  
- **[Risk] Missing `WeekRepository.update` in tests** → Update in-memory repo and `default-app-services-extras` in same PR as use case.  
- **[Trade-off] Two-step delete week (dialog → confirm)** → Slightly more clicks than old inline button; clearer and matches fertilizer flow.

## Migration Plan

No data migration. Deploy is front-end + small application/repository addition. Rollback: revert UI to button rows (behavior unchanged at persistence layer).