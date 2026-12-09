# Tasks

## 1. Application — update week label

- [x] 1.1 Add `update(week)` to `WeekRepository` and implement in IndexedDB and in-memory adapters; verify repository tests or compile passes.
- [x] 1.2 Implement `updateProgramWeekLabelUseCase` with not-found and empty-label errors; add unit tests and verify `npm test` for that file passes.
- [x] 1.3 Expose `updateWeekLabel` on nutrition program API and test helpers; verify TypeScript build passes.

## 2. Spreadsheet presentation

- [x] 2.1 Make week column headers clickable buttons with reduced typography and call `onWeekHeaderClick`; verify `program-spreadsheet-model` tests still pass.
- [x] 2.2 Make fertilizer names clickable with `onFertilizerNameClick`; add or extend component tests asserting callbacks fire on click.
- [x] 2.3 Remove reliance on external remove button rows from spreadsheet props (if any); verify spreadsheet renders only grid chrome.

## 3. Program detail page dialogs

- [x] 3.1 Remove per-week and per-fertilizer button rows above the grid; verify manually or via test that those buttons are absent.
- [x] 3.2 Add week management dialog (edit label, Save, Delete week → `ConfirmActionDialog`); wire save to `updateWeekLabel` and delete to existing `removeWeek`; verify page tests cover open/save/delete paths.
- [x] 3.3 Wire fertilizer name click to existing `ConfirmActionDialog` remove-fertilizer flow; verify page test confirms dialog opens from row header click.

## Workflow follow-up

- Archive or sync `nutrition-program-editor` specs when this change ships alongside `redesign-nutrition-program-editor`.