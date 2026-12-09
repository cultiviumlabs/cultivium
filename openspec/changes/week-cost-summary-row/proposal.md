# Proposal: Week cost summary row

## Why

Agronomists already see estimated cost per fertilizer dose when a spreadsheet cell is focused, and element totals for the selected week in the **Week nutrients** card. They still need a single glance at **how much that week costs in total** across all fertilizers without summing mentally or clicking every cell.

## What Changes

- Add a **Cost** row at the bottom of the **Week nutrients** summary table (same card, same selected week as nutrient totals).
- Compute the row as the sum of per-dosage estimated costs for every fertilizer in that week, using the same pricing rules as the dosage cost consult panel (snapshot unit price first, then current catalog price).
- When some dosages lack a resolvable price, show a **partial total** for priced dosages plus an English **warning** that states how many fertilizers were excluded (no misleading full-week total).
- When no dosage in the week has a resolvable price but the week has fertilizers with positive planning intent, show cost unavailable with explanation.
- Recalculate the row from **cell drafts** before commit, consistent with nutrient totals.
- The cost row MUST remain visible when reference volume is invalid for nutrient batch mass totals (cost does not depend on batch mg display).
- **Out of scope:** new persistence fields, changing snapshot or price capture, merging or removing `DosageCostConsultPanel`, nutrient-level pricing, multi-currency conversion.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `nutrition-program-editor`: Week nutrient summary card gains a trailing **Cost** row, partial-total policy, draft-driven refresh, and English warning copy.

## Impact

- **Presentation:** `WeekNutrientSummaryPanel`, `NutritionProgramDetailPage`, new or extended view-model module next to `week-nutrient-summary-model` or `dosage-display-model`.
- **Tests:** Unit tests for week cost aggregation (full, partial, none, mixed currency, drafts, zero quantities).
- **OpenSpec:** Delta requirement(s) under `nutrition-program-editor`; no domain or backup schema changes.