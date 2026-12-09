# Design: UX-06 — Data entry safety

## Dosage validation (NPE-02)

Parse cell drafts in `program-spreadsheet-model` with a single function shared by the grid and tests. Rules align with `assertValidDosageRecord`: finite numbers with `quantity >= 0`. An empty or whitespace-only draft parses as **0** (same as `Number("")` today). Non-finite and negative drafts are rejected before `onCommitCell` runs.

Invalid commits set a per-cell error string in page state (`cellFieldErrors`), render on the `TextField` (`error`, `helperText`, `aria-invalid`), and do not clear the draft. The nutrient summary already ignores invalid drafts via `effectiveSpreadsheetCellQuantity`.

Successful commits clear the draft and any cell error. Failed `reviseApplication` calls set the cell error from the user-facing message and keep the draft; page-level `actionError` is not used for cell validation (only unexpected failures if needed).

**Keyboard:** Enter and Tab attempt commit; invalid values block Tab navigation to the next cell. Arrow keys move focus without committing. Escape clears the draft and error and restores the displayed committed value.

## Fertilizer row removal (NPE-03)

The sticky fertilizer column shows plain name + unit suffix and a trailing `IconButton` with tooltip and `aria-label` "Remove {name} from program". The name is not a button. The page still opens `ConfirmActionDialog` via the same state as today.

## Interaction matrix

| Action | Invalid draft | Valid draft |
| --- | --- | --- |
| Blur | Show error, no persist | Persist |
| Enter | Show error, keep focus | Persist |
| Tab | Show error, no tab move | Persist, then tab |
| Arrows | Navigate (no commit) | Navigate (no commit) |
| Escape | Revert draft to committed | Revert draft to committed |