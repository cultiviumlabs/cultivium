# Design

## Context

See `proposal.md`. `buildProgramSpreadsheetModel` sorts plan fertilizer rows with `localeCompare` on name. `NutritionProgram` has no row-order field.

## Goals / Non-Goals

**Goals:** Persist per-program fertilizer row order; DnD + keyboard on spreadsheet body rows; backup compatibility.

**Non-Goals:** Nutrient card ordering; week columns; reordering archived fertilizers globally.

## Decisions

### 1. `fertilizerDisplayOrderIds` on program

Same pattern as planned nutrient order but for **fertilizer** UUIDs. Empty/absent → name sort.

### 2. Sort helper

`sortFertilizerIdsForProgramDisplay(planIds, nameById, savedOrderIds)` — saved index first, then `localeCompare` on display name for the rest.

### 3. UI in `ProgramSpreadsheet`

`@dnd-kit/sortable` on fertilizer `TableRow`s only; drag handle + move up/down in the sticky name column. Persist via `updateFertilizerDisplayOrder` on change. Cost row unchanged below fertilizer rows.

### 4. Backup

Optional key on `nutritionPrograms[]`; sanitize unknown fertilizer ids against backup `fertilizers` collection on import.

## Migration Plan

No data migration; existing programs keep name sort until user reorders.