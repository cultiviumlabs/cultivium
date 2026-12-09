# Design: UX-08 — Explicit week selection

## State

- `selectedWeekId` lives on `NutritionProgramDetailPage` (same state that drives `buildWeekNutrientSummary`).
- `ProgramSpreadsheet` receives `selectedWeekId`, `onWeekSelect`, and `onWeekManage`. Hover preview week id stays local to the spreadsheet.

## Reconciliation

- On detail load: `reconcileSelectedWeekId(previous, detail)` keeps a valid selection or defaults to lowest `sortOrder`.
- Before removing the selected week: `selectedWeekIdAfterRemoval(weeks, removedId, current)` picks the column at the same index when possible, otherwise the nearest remaining column.

## Header interaction

- Select control: full header label button, `aria-pressed` when selected, activates selection on click and Enter or Space.
- Manage control: small icon button with `aria-label` `Manage {label}`, opens the existing week edit dialog without changing selection unless the user deletes the selected week.

## Visual

- Selected column: header and body cells use theme `action.selected` plus stronger header `fontWeight` when selected.
- Hover preview (non-selected column): header and body use `action.hover` while the pointer is over the header.

## Summary

- `WeekNutrientSummaryPanel` always reflects `selectedWeekId`, not hover preview.