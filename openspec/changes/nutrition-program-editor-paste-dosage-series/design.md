# Design: Paste fertilizer dosage series

## Context

See `proposal.md`. The grid already maps rows to fertilizers and columns to weeks (`buildProgramSpreadsheetModel`), validates single drafts with `parseSpreadsheetDosageDraft`, and persists via `dosages.reviseApplication` per cell. There is no clipboard handler today.

## Goals / Non-Goals

**Goals:**

- Parse series paste in the model layer with unit tests.
- Intercept paste in `SpreadsheetCellInput` only when the parser recognizes a multi-token series.
- Apply values to the focused row’s weeks in column order, always from column index 0.
- All-or-nothing validation before any persistence.
- Sequential `reviseApplication` calls, skipping quantities unchanged from committed values, then one `loadDetail({ silent: true })`.

**Non-Goals:**

- New bulk domain API or transaction wrapper (unless persistence failures force a follow-up).
- Paste starting at the focused column.
- Comma decimal locales, CSV with commas, or multi-row grid paste.

## Decisions

### Series detection

Add `parseDosageSeriesPaste(text)` returning either `{ ok: true, quantities: number[] }` or `{ ok: false, message }`.

- Split on whitespace (`/\s+/`) after trim; drop empty segments.
- **Series** only when `segments.length >= 2`; each segment parsed with the same rules as `parseSpreadsheetDosageDraft` (empty segment fails the whole paste).
- Single segment returns `ok: false` with a sentinel or a dedicated `isSeries: false` variant so the UI falls back to native paste.

**Alternative:** Treat one segment as “series of length 1” mapping only week 1 — rejected because it breaks pasting a single number into the focused cell.

### Week mapping

Use `model.columns` order (already sorted by `sortOrder`). For indices `0..min(columns.length, quantities.length) - 1`, set week `i` to `quantities[i]`. Columns with index `>= quantities.length` are not updated.

**Alternative:** Anchor at focused column — out of scope per proposal.

### Persistence orchestration

New callback from page → spreadsheet: `onPasteDosageSeries(fertilizerId, quantities: number[])`.

Page logic:

1. Build list of `{ recipeId, dosageId, quantity }` from model for that row.
2. If any target cell has `dosageId === null`, show English error on focused cell (should not happen after add-fertilizer; guard anyway).
3. Validate all mapped quantities upfront (already done by parser).
4. Set `isPastingRow` (or reuse action loading) for feedback.
5. `for` each changed cell: `await reviseApplication` — catch `NO_EFFECTIVE_CHANGE` like single commit.
6. On any hard failure: set error on focused cell, stop further commits, do not clear successful prior revisions in the same paste (document as known limitation; rare if validation is correct).
7. On full success: `loadDetail({ silent: true })`, clear row drafts touched.

**Alternative:** One new use case `reviseFertilizerRowDosages` — cleaner but wider scope; defer unless sequential calls prove too slow or inconsistent.

### UX feedback

- `preventDefault` on paste when handling series.
- Page-level `CircularProgress` near spreadsheet or disabled grid while `isPastingRow`.
- Success: silent refresh (cells show committed values); optional brief snackbar only if existing patterns use it — prefer minimal noise.

### Focus after paste

Keep focus on the cell where paste occurred; clear its draft after success. Do not auto-advance.

## Risks / Trade-offs

| Risk | Mitigation |
| --- | --- |
| Partial persistence if revision 7/12 fails | All-or-nothing validation pre-loop; stop on first error; user refreshes or retries |
| 12 sequential API calls feel slow | Single reload at end; loading indicator; bulk API as follow-up if needed |
| Excel paste includes trailing empty tab | Trim split; reject empty tokens in series |
| User expects comma decimals | Out of scope; document in support |

## Migration Plan

Ship behind no flag — behavior is additive. No data migration.

## Open Questions

(none — anchor-at-week-1 and unchanged tail weeks confirmed via user acceptance of capture)