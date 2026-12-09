# Design

## Context

See `proposal.md`. The program detail page uses `ProgramSpreadsheet` and loads `NutritionProgramDetail` (weeks, recipes, dosages, active snapshots). Composition normalization and dosage per-liter helpers exist; aggregated delivery mg per recipe does not. Specs currently forbid presenting recipe nutrient totals (`domain-foundations`).

## Goals / Non-Goals

**Goals:**

- Pure domain function(s) to compute per-recipe nutrient deliveries (mg element per nutrient for the program reference volume).
- Persist `nutrientDeliveries` on each `recipe` and refresh on every mutation that affects totals.
- Side panel UX: default first week, hover week headers to switch panel week, live preview using uncommitted cell drafts.

**Non-Goals:**

- Nutrient targets, charts, optimization, or comparing weeks side-by-side.
- Persisting draft-only values (preview is ephemeral).
- A tenth backup root collection (deliveries live on `recipes`).
- Replacing or merging `DosageCostConsultPanel` in this change.

## Decisions

### 1. Persist deliveries on `recipes`

**Choice:** `recipe.nutrientDeliveries: Array<{ nutrientId, amountMg }>` (only finite, non-negative amounts for successfully computed nutrients).

**Alternatives:** New collection (rejected: backup contract); derive-only (rejected: v1 persistence requirement).

**Consistency:** After any successful write that touches recipe dosages or program `referenceVolume`, application layer runs the engine and `recipeRepository.update` with a full replacement array. Domain tests assert `persisted === recompute(inputs)`.

### 2. Engine location and API

**Choice:** `src/domain/recipe-nutrient-delivery/` (or equivalent) with:

- `computeDosageNutrientDeliveryMg(...)` per dosage + snapshot + reference volume.
- `aggregateRecipeNutrientDeliveries(...)` over all dosages in a recipe.

**Inputs per dosage:** `quantity`, `quantityUnit`, snapshot `compositionEntries` (normalized value + base), snapshot density pair when present, program `referenceVolume` (L).

**Output:** Map keyed by `nutrientId` with `amountMg` (IEEE-754, no presentation rounding). Entries omitted or marked unavailable when conversion rules require missing data (align with existing `unavailable` patterns).

**Nutrient universe for aggregation:** Union of `nutrientId` from all active snapshots in the recipe; nutrients with zero total MAY be omitted from persistence but the UI panel SHOULD show plan-wide nutrients from fertilizers in the program (product decision: show union of nutrients declared in any plan fertilizer snapshot, `amountMg` 0 when absent).

### 3. Calculation pipeline (per dosage)

1. `normalizeDosageQuantityPerLiter` → g/L or mL/L of product in the reference solution.
2. For liquids (ML), convert applied product rate to mass rate using snapshot density; without density, entire dosage contribution is unavailable for mass-based composition bases.
3. For each `compositionEntry`, convert normalized concentration to **mg element per liter of solution** using existing `convertConcentrationValue` / domain rules, then multiply by `referenceVolume` L to get **mg per nutrient from this dosage**, OR compute from total product mass applied (`quantity` or mass from mL × density) when base is `% m/m`.
4. Sum mg across dosages per `nutrientId`. P/K already elemental in snapshot normalized values.

Presentation multiplies nothing extra: totals are **for the full reference volume batch**, not mg/L in the UI.

### 4. When to recompute persisted deliveries

| Event | Scope |
|--------|--------|
| `reviseApplication` | That recipe |
| Add fertilizer to program | All recipes (new zero dosages) |
| Remove fertilizer | All affected recipes |
| Add week | New recipe (zeros → empty or zero deliveries) |
| Remove week | Delete recipe (and deliveries) |
| Update program reference volume | **All** recipes in program |
| Fertilizer replacement on dosage | That recipe |

Run recompute in the same transaction / persistence unit as the triggering write when IndexedDB allows.

### 5. UI layout and week selection

**Choice:** `Stack direction={{ xs: 'column', lg: 'row' }}`: spreadsheet flex-grows; `WeekNutrientSummaryPanel` fixed width (~280–320px) on `lg+`, `position: sticky; top: …` below page header.

**Week selection state:**

- Initial: week with minimum `sortOrder`.
- `onMouseEnter` on week header cell (not while editing week dialog) sets `summaryWeekId`.
- Keyboard: optional `onFocus` on week header button mirrors hover for a11y.

**Draft preview:** Build effective quantities: for each cell key `fertilizerId:recipeId`, use `cellDrafts[key]` when parseable finite number ≥ 0, else committed dosage quantity. Reference volume: use draft from control only after save for persistence; for **preview**, use committed program value (changing reference volume requires Save — existing behavior). Re-run client-side engine on draft model without persisting until commit.

### 6. Panel content

- MUI `Paper` outlined; heading “Week nutrients” + week label.
- List: `Typography` rows `symbol` + formatted mg (presentation rounding only).
- Sort: macronutrients first (seed order), then micronutrients, then beneficial; tie-break by symbol.
- `aria-live="polite"` when totals change.
- English UI strings consistent with editor.

### 7. Backup / migration

Existing recipes without `nutrientDeliveries`: on app open or lazy on read, recompute from stored dosages/snapshots and persist (one-time repair in repository or migration step).

## Risks / Trade-offs

- **[Risk] Cache drift from engine** → Mitigation: single recompute function used by persistence and tests; no hand-maintained totals in UI.
- **[Risk] Hover swaps week while user reads panel** → Mitigation: only header hover, not body cells; subtle highlight on active week column.
- **[Risk] Draft preview vs saved reference volume** → Mitigation: document in UI only if needed; same as today for volume (save to apply).
- **[Risk] Performance on 12 weeks × many fertilizers** → Mitigation: O(dosages × entries) is small; recompute all recipes on reference volume change acceptable for v1.

## Migration Plan

1. Ship domain engine + tests.
2. Extend recipe type, IndexedDB, repositories, backup validation.
3. Wire recompute into existing use cases.
4. Backfill `nutrientDeliveries` for existing data on load/migration.
5. Ship panel + hover + draft preview.

Rollback: panel can be hidden; nullable deliveries ignored if engine rolled back (prefer forward-fix).

## Open Questions

None — product choices for default week, hover, drafts, persistence, and mg totals are confirmed.