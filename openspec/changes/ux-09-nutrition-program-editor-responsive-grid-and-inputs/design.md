# Design: UX-09 — Responsive grid and input improvements

## Responsive week columns

- Raise `spreadsheetWeekColumnWidthPx` from 48 to **72** so typical dosage values and touch targets remain usable.
- Keep `Table` at `width: max-content` and `TableContainer` at `overflow: auto` so narrow viewports scroll horizontally instead of compressing columns below the minimum.
- Sticky fertilizer column and sticky header styles stay on existing `spreadsheetFertilizerColumnSx` / MUI `stickyHeader`.

## Add fertilizer dialog

- New `AddFertilizerToProgramDialog` presentation component wrapping MUI `Autocomplete`.
- Options are the page’s `addableFertilizers` list (non-archived, not already in program).
- `getOptionLabel`: fertilizer name. Secondary line: physical state label and optional description.
- Props: `options`, `optionsLoading`, `optionsError`, `onConfirm`, `onClose`, `open`.
- Submit disabled when no valid selection; confirm calls existing `addFertilizer` use case path unchanged.

## Suggested week label

- `suggestNextWeekLabel(labels, nextSortOrder)` in `program-spreadsheet-model.ts`.
- Parse `Week N` labels (same pattern as header display); suggest `Week {maxN + 1}` when any match exists.
- Otherwise fall back to `defaultWeekLabel(nextSortOrder)` from domain defaults.
- On **Add week** open, set draft to suggestion; user may edit before save. Does not rename existing weeks.