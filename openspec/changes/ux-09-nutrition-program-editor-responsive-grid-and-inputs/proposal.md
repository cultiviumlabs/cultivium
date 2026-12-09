# Proposal: UX-09 — Responsive grid and input improvements

## Why

Week columns at 48px make dosage values hard to read and cells hard to tap. The Add fertilizer flow uses a native-style select that does not scale with catalog size. Add week starts with an empty label despite predictable naming.

## What Changes

- **Editor:** Wider minimum week column width with horizontal scroll when the viewport is narrow; sticky first column and header unchanged.
- **Editor:** Add fertilizer dialog uses MUI Autocomplete with search, loading, error, and empty states.
- **Editor:** Add week dialog pre-fills a suggested next label derived from existing week labels.

## Out of Scope

Week reordering, bulk editing, nutrient targets, program metadata, calculation changes, spreadsheet redesign, unrelated audit items.

## Capabilities

### Modified Capabilities

- `nutrition-program-editor`: Responsive week column sizing; searchable fertilizer picker; suggested week label on add.