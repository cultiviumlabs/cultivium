# Proposal: Refine program editor header actions

## Why

The nutrition program spreadsheet currently places **Remove week** and **Remove fertilizer** actions in button rows above the grid. That clutters the layout, separates actions from the columns and rows they affect, and offers no way to rename a week without leaving the editor flow. Moving week and fertilizer management into clickable grid headers keeps the sheet compact and matches spreadsheet mental models (edit column title in place; act on the row label).

## What Changes

- Remove the toolbar rows of per-week **Remove {label}** buttons and per-fertilizer **Remove {name}** text buttons above the spreadsheet.
- **Week column headers** in the grid become clickable controls that open a small dialog to edit the week **label** and optionally **delete the week** (with the same destructive confirmation semantics as today).
- **Fertilizer row labels** (name) become clickable and open a confirmation dialog to remove the fertilizer from the program plan (reuse existing remove-fertilizer flow).
- Reduce typography size in week column headers so wide programs remain scannable.
- Add an application use case (and persistence `update`) to change a week’s `label` when the user saves from the week dialog.
- **Out of scope:** Reordering weeks, editing `sortOrder` in the UI, nutrient totals, or changes to cell-editing behavior.

## Capabilities

### New Capabilities

_None — behavior extends the existing program editor capability._

### Modified Capabilities

- `nutrition-program-editor`: Week removal entry point, week label editing, fertilizer removal entry point, and week header presentation.

## Impact

- **Presentation:** `ProgramSpreadsheet.tsx`, `NutritionProgramDetailPage.tsx`; possible small dialog components; tests for page/spreadsheet interaction.
- **Application:** New `updateProgramWeekLabel` (or equivalent) use case; `WeekRepository.update` in IndexedDB and in-memory adapters.
- **OpenSpec:** Delta under `nutrition-program-editor` in this change; aligns with completed `redesign-nutrition-program-editor` once archived/synced.