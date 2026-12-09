# Tasks

## 1. Cost resolution helper

- [x] 1.1 Add numeric line-cost resolution alongside `buildDosageCostViewModel` in `dosage-display-model.ts` and extend `dosage-display-model.test.ts` to cover snapshot, catalog, unavailable, and zero quantity.

## 2. Week aggregation model

- [x] 2.1 Implement `buildWeekDosageCostSummary` (or equivalent) with partial sum, excluded count, mixed-currency guard, and draft quantities; add `week-dosage-cost-summary-model.test.ts` for full, partial, none, mixed currency, and draft scenarios.

## 3. Summary panel UI

- [x] 3.1 Extend `WeekNutrientSummaryPanel` with **Cost** row, em dash in concentration column, warning `Alert` for partial totals, and divider styling; update `WeekNutrientSummaryPanel.test.tsx` for full, partial, unavailable, and invalid reference volume cases.

## 4. Page wiring

- [x] 4.1 Compute week cost in `NutritionProgramDetailPage` and pass into the panel; extend `NutritionProgramDetailPage.test.tsx` if coverage exists for summary wiring, or add focused test for cost row rendering.

## Workflow follow-up

- Run `openspec validate week-cost-summary-row` before apply.
- Archive the change after implementation and review per project workflow.