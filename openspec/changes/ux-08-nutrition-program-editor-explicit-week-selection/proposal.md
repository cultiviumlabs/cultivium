# Proposal: UX-08 — Explicit week selection

## Why

The week nutrient summary follows pointer hover over column headers. That behavior is unreliable on touch devices and prevents keeping one week selected while inspecting nutrient totals.

## What Changes

- **Editor:** Explicit **selected week** shared by the spreadsheet column highlight and the week nutrient summary card.
- **Editor:** Primary column header control selects the week (click, tap, keyboard). Pointer hover may preview the column only; it MUST NOT change the summary week.
- **Editor:** Week label editing and deletion remain available through a separate manage control on each header.
- **Presentation model:** Helpers to reconcile selected week after reload, add week, or remove week.

## Out of Scope

- Nutrient targets, week reordering, bulk editing, calculation rule changes, reference volume semantics, spreadsheet redesign, unrelated UX findings.

## Capabilities

### Modified Capabilities

- `nutrition-program-editor`: Week selection and summary synchronization; week header interaction split between select and manage.