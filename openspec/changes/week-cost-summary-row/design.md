# Design: Week cost summary row

## Context

See `proposal.md` for motivation. The program detail page already has:

- `DosageCostConsultPanel` for the focused cell (`buildDosageCostViewModel` in `dosage-display-model.ts`).
- `WeekNutrientSummaryPanel` fed by `buildWeekNutrientSummary` for the **selected week** (`summaryWeekId`), including draft quantities via `effectiveSpreadsheetCellQuantity`.

This change adds week-level cost aggregation to the same nutrient summary card without new persistence.

## Goals / Non-Goals

**Goals:**

- One **Cost** table row after nutrient lines, aligned with the existing three-column layout (symbol, concentration, batch total).
- Numeric partial sum with English warning when some fertilizers in the week lack a resolvable estimated cost.
- Same selected week and draft merge rules as nutrient totals.
- Cost visible even when reference volume draft is invalid for nutrient batch mass.

**Non-Goals:**

- Persisting week totals on recipes or programs.
- Replacing or merging the per-cell dosage cost panel.
- Listing excluded fertilizer names in v1 (count-only warning).
- Cross-currency conversion.

## Decisions

### 1. Aggregation module separate from nutrient delivery

**Choice:** Add `buildWeekDosageCostSummary` (name may vary) in presentation layer, e.g. `week-dosage-cost-summary-model.ts`, not inside `week-nutrient-summary-model.ts`.

**Rationale:** Nutrient delivery is domain/engine; cost reuses snapshot/catalog rules already in `dosage-display-model`. Keeps mg and money types separate.

**Alternative:** Extend `WeekNutrientSummaryLine` with a pseudo-nutrient `Cost` — rejected (wrong semantics, pollutes nutrient sorting).

### 2. Reuse pricing resolution, expose numeric line cost

**Choice:** Extract or add `resolveDosageLineCostAmount(...)` next to `resolveCostUnitPrice` returning `{ amount, currencyCode, source } | undefined` for one dosage. Week builder sums `amount` for included lines.

**Rationale:** Avoids parsing `headline` strings; single source of truth with `buildDosageCostViewModel`.

### 3. Partial total policy (confirmed)

**Choice:**

| Condition | UI |
|-----------|-----|
| All dosages in week resolvable (including quantity 0) | Show formatted total only |
| Some resolvable, some not, sum > 0 or any included | Show partial total + warning: count of excluded fertilizers |
| No resolvable dosages, week has plan rows | Cost unavailable + warning that no fertilizer has price |
| Multiple distinct currencies among resolvable lines | No sum; unavailable + explain mixed currency |
| No fertilizers in plan | Same as today for empty nutrients card; cost row shows `0` or em dash consistent with empty copy |

Excluded dosages: missing snapshot/catalog price, non-convertible price unit, non-finite or non-positive unit price.

**Alternative:** All-or-nothing total — rejected per product decision.

### 4. Column mapping for Cost row

**Choice:** Column 1 label `Cost`; column 2 em dash; column 3 formatted `amount currency` (e.g. `42.50 BRL`). Optional short prefix `Partial total` in column 3 when `excludedCount > 0`.

**Rationale:** Concentration column does not apply to money; batch total column is the natural place for a week scalar total.

### 5. Warning presentation

**Choice:** MUI `Alert` `severity="warning"` below the table when `excludedCount > 0`, or when mixed currency blocks sum. Copy in English, e.g. `Partial total — 2 fertilizers without price`.

**Rationale:** Meets UX rules (not color alone); consistent with consult panel alerts.

### 6. Page wiring

**Choice:** `NutritionProgramDetailPage` computes `weekCostSummary` in `useMemo` alongside `summaryLines`, passing `detail`, `summaryWeekId`, `cellDrafts`, fertilizer catalog, and `catalogPricesByFertilizerId`. `WeekNutrientSummaryPanel` receives optional `costSummary` prop.

**Rationale:** Mirrors existing page-level data assembly for focused cell cost.

## Risks / Trade-offs

- **[Risk] Partial totals mistaken for full week cost** → Mitigation: explicit `Partial total` wording and warning with excluded count; tests lock copy.
- **[Risk] Catalog price changes alter week total while snapshots differ per cell** → Mitigation: same behavior as cell consult panel; no new policy.
- **[Risk] Mixed currency in one program** → Mitigation: refuse sum; rare in intended use.

## Migration Plan

Presentation-only deploy; no schema migration. Rollback: remove row and view-model.