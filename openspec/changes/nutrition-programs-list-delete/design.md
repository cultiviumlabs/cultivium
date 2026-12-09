# Design: Delete nutrition program from programs list

## Approach

Reuse existing patterns from `FertilizersPage` and `NutritionProgramDetailPage`: `IconButton` + `Tooltip` in a trailing table column, `ConfirmActionDialog` with `confirmColor="error"` for delete, and `getUserFacingErrorMessage` for failures.

## Application layer

Add `deleteNutritionProgramUseCase(programId, context)`:

1. Load program; if missing, throw `NUTRITION_PROGRAM_NOT_FOUND`.
2. List weeks for the program; for each week, call existing `removeProgramWeekUseCase` (deletes dosages, recipe, week).
3. `programRepository.remove(programId)`.

No new persistence methods; `NutritionProgramRepository.remove` already exists.

## Presentation (`NutritionProgramsPage`)

- Table header: add visually hidden or short **Actions** column (`scope="col"`).
- Each row: `DeleteOutlineIcon` in `IconButton`, `aria-label` `Delete {program.name}`, tooltip "Delete program".
- State: `pendingDelete: NutritionProgram | null`, `isDeleting`.
- Dialog title **Delete program**; description `Permanently delete "{name}"? All weeks, recipes, and dosages in this program will be removed. This cannot be undone.`
- Confirm label **Delete**; cancel disabled while deleting.
- On confirm: `await nutritionPrograms.delete(id)`, then `loadPrograms()` or filter local state; clear pending on success.

## UX / accessibility

- Delete control only on populated table (not empty state).
- Icon button `size="small"` and `color="error"` aligned with fertilizers list.
- Keyboard: icon is focusable; dialog traps focus per MUI `Dialog`.

## Testing

- Use case: program with two weeks and dosages; after delete, program and children gone.
- Page: two programs; click delete → dialog; confirm calls mock `delete` and row disappears.