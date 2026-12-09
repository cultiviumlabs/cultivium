# Proposal: Nutrition program fertilizer row display order

## Why

Programs often list many fertilizers in the planning spreadsheet. Alphabetical row order does not match how agronomists read a mix (carrier first, micros grouped, etc.). Per-program drag-and-drop row order makes the sheet easier to scan without changing dosages or calculations.

## What Changes

- **Persistence:** Optional `fertilizerDisplayOrderIds` on each nutrition program (ordered fertilizer UUIDs). Absent or empty means sort rows by fertilizer name (current default).
- **Editor:** Reorder **fertilizer spreadsheet rows** via drag-and-drop and keyboard move controls. The **Cost** summary row in the grid stays last and is not reorderable.
- **Display rules:** Order applies to fertilizers in the program plan; plan fertilizers not in the saved list appear after ordered ones, sorted by name among themselves; unknown fertilizer ids in the saved list are ignored.
- **Lifecycle:** Order persists on reload; duplication and wizard-created programs copy the reference/source program order when present.
- **Backup:** Export includes `fertilizerDisplayOrderIds` when non-empty; import accepts files without the field and strips unknown fertilizer ids.
- **Out of scope:** Week column reorder; nutrient summary card order; changing per-dosage `sortOrder` semantics beyond staying consistent with row order when needed for display.

## Capabilities

### Modified Capabilities

- `domain-foundations`: Optional `fertilizerDisplayOrderIds` on nutrition programs; duplication copies order.
- `nutrition-program-editor`: Spreadsheet fertilizer row reorder (DnD + keyboard); rows respect program order.
- `local-data-and-backup`: Optional `fertilizerDisplayOrderIds` on `nutritionPrograms` in export/import.

## Impact

- **Domain:** `NutritionProgram`, validation, duplication, sort helper for spreadsheet rows.
- **Application:** `updateFertilizerDisplayOrder` use case; wizard copies reference order.
- **Infrastructure:** IndexedDB, backup validation/export.
- **Presentation:** `ProgramSpreadsheet` + `program-spreadsheet-model`; `@dnd-kit` for row DnD.