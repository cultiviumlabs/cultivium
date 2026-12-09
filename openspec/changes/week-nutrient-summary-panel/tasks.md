# Tasks

## 1. Recipe nutrient delivery engine

- [x] 1.1 Add `src/domain/recipe-nutrient-delivery/` with per-dosage and per-recipe aggregation returning mg per `nutrientId` — verify Vitest covers g/L, mg/L, % m/m with density, P₂O₅-normalized snapshots, and unavailable liquid-without-density cases with numeric tolerance.
- [x] 1.2 Export a single public aggregate API usable from application and presentation — verify no imports from React or IndexedDB in the domain module.

## 2. Recipe persistence and backup

- [x] 2.1 Extend `Recipe` type, validation, and `recipeRepository.update` for `nutrientDeliveries` — verify domain tests reject invalid `nutrientId` or negative `amountMg`.
- [x] 2.2 Update IndexedDB recipe store and read-time backfill when `nutrientDeliveries` is absent — verify migration/backfill test recomputes from fixtures.
- [x] 2.3 Extend backup export/import validation for `nutrientDeliveries` on recipes — verify `validate-backup-envelope` tests include required field and reference checks.

## 3. Application recompute hooks

- [x] 3.1 Add `recomputeRecipeNutrientDeliveries` (or equivalent) in application layer calling the domain engine — verify unit test: persisted array equals engine output for a fixture recipe.
- [x] 3.2 Invoke recompute after dosage revise, add/remove fertilizer, add/remove week, fertilizer replacement, and program reference volume update — verify use-case tests assert recipe store updated in each flow.
- [x] 3.3 Include `nutrientDeliveries` on recipes in `getNutritionProgramDetail` when recipes are loaded — verify detail test asserts deliveries present.

## 4. Week nutrient summary UI

- [x] 4.1 Add `WeekNutrientSummaryPanel` (symbol + formatted mg, unavailable state, `aria-live`) — verify component tests for formatting and unavailable copy.
- [x] 4.2 Layout `NutritionProgramDetailPage` with spreadsheet + side panel responsive stack — verify page test or snapshot finds panel beside grid at `lg`.
- [x] 4.3 Default summary to lowest `sortOrder` week; wire week header `onMouseEnter` and focus to select summary week — verify interaction test: hover Week 5 updates displayed week label.
- [x] 4.4 Merge `cellDrafts` into preview model and run domain engine client-side for selected week — verify test: draft cell changes totals before commit without persisting deliveries.

## Workflow follow-up

- Archive `week-nutrient-summary-panel` after review, syncing `recipe-nutrient-delivery` into `openspec/specs/` and merging capability deltas.
- Run full `npm test` before archive.