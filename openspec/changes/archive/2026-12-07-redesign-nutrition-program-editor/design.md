# Design: Nutrition program spreadsheet editor

## Context

See `proposal.md`. Current code stores `referenceVolume` on each `dosage` and creates programs without weeks. The detail page uses dialogs. Spec deltas in this change move reference volume to `nutritionProgram`, seed 12 weeks on create, and treat the UI as an Excel-like grid.

## Goals / Non-Goals

**Goals:**

- Spreadsheet UX on MUI Core (`TextField` in cells or contenteditable pattern with controlled state).
- Domain rules: program `referenceVolume`, derived `quantityUnit`, quantity ≥ 0, one dosage per (recipe, fertilizer).
- Create program → 12 weeks + default reference volume (e.g. 100 L).
- Add fertilizer → 12 dosages at quantity 0 with snapshots.

**Non-Goals:**

- Nutrient concentration columns; duplicate program; drag-reorder weeks; MUI X Data Grid.
- User picking G/mL per cell.
- Per-dosage reference volume in UI.

## Decisions

### 1. Reference volume on program

| Store | Rationale |
|-------|-----------|
| `nutritionProgram.referenceVolume` (+ `referenceVolumeUnit` = `L`) | Single “per X liters” for entire sheet |

On program reference volume change: application service updates program record and creates `USER_REVISION` snapshots for all dosages with quantity > 0 (or all dosages—product choice: **all dosages** so cost capture stays consistent). Spec requires snapshot uses program volume.

Dosage entity: **remove** persisted `referenceVolume` fields from dosage table or keep denormalized copy synced from program on write—prefer **remove from dosage** and read through program in domain; snapshots still store capture. Backup JSON: add fields on `nutritionPrograms`; dosage objects drop reference fields at archive time (migration task).

### 2. Solid vs liquid → g vs mL

**Rule (approved for v1):** complete density pair ⇒ **liquid** ⇒ `ML`; otherwise **solid** ⇒ `G`.

Aligns with optional density on fertilizer entity without new enum. Document in UI row header (`(g)` / `(mL)`).

**Alternative rejected:** explicit `physicalForm` on fertilizer—extra catalog field not requested.

### 3. Excel-like interaction

- Native `<input type="number">` or MUI `TextField` `size="small"` in `TableCell`, `variant="standard"`, no border until focus.
- Commit on `blur` and `Enter`; `Escape` reverts local edit.
- Tab moves to next week cell same row; Shift+Tab previous; arrow keys move focus (presentation-only keyboard map).
- Debounce optional; v1 commit on blur only to reduce snapshot churn.

Material revision: changing quantity from 0 to >0 or changing positive quantity triggers `USER_REVISION` / creation rules as today. Changing 0→0 no-op.

### 4. Add fertilizer row

Use case `addFertilizerToProgram(programId, fertilizerId)`:

1. Validate fertilizer not archived, has composition.
2. For each week → recipe, insert dosage quantity 0, unit derived, `sortOrder` 1, snapshot `USER_CREATION` with program reference volume.

Remove row: delete all dosages for that fertilizer across program recipes (confirm in UI).

### 5. New program creation

Extend `createNutritionProgramUseCase` (or orchestrator) to:

1. Insert program with default `referenceVolume` (100 L unless user sets on create dialog later).
2. Loop `sortOrder` 1..12, `addWeek` with label `Week ${n}`.

Programs list dialog may add optional reference volume; else default.

### 6. Remove week

New `removeProgramWeek(programId, weekId)` with referential delete of recipe + dosages (snapshots orphaned per existing orphan rules).

### 7. View-model

`program-spreadsheet-model.ts`: matrix[feritilizerId][weekId] = quantity; metadata for unit suffix; program reference volume separate.

### 8. Multiple dosages

Disallowed; migration merges duplicates if any exist in IndexedDB.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| Solid product with density misclassified as liquid | Future: explicit form on fertilizer; document heuristic in UI help |
| Many snapshots on add fertilizer (12 creates) | Acceptable; batch insert |
| Reference volume change touches many snapshots | Confirm dialog; background progress for large programs |
| IndexedDB schema change | Version bump + migration from dosage.referenceVolume to program |

## Migration Plan

1. Add `referenceVolume` to programs; backfill from first dosage or 100 L.
2. Deduplicate (recipeId, fertilizerId) dosages.
3. Allow quantity 0.
4. Deploy presentation spreadsheet.

Rollback: keep schema backward only if migration reversible—export backup first.

## Open Questions

- Default `referenceVolume` at create: **100 L** unless user specifies on “New program” dialog (recommended: show field default 100).
- Changing program reference volume: confirm with user before mass snapshot revision.