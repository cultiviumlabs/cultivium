# Proposal: Week nutrient summary panel

## Why

Agronomists editing a nutrition program need to see how much of each element (N, P, K, …) a week delivers across all fertilizers in the plan, not only per-cell cost. Foundations deferred recipe-level nutrient totals and a full delivery engine; the spreadsheet editor is in place, so users can compare weeks without exporting or manual calculation.

## What Changes

- **Domain:** Decoupled **recipe nutrient delivery** engine that aggregates total **milligrams of element** per nutrient for one recipe using program reference volume, dosage quantities, and **active snapshot** composition (including stoichiometry already stored in `compositionEntries`).
- **Domain / persistence:** Each **recipe** persists a denormalized `nutrientDeliveries` list (nutrient id + `amountMg`) kept in sync whenever dosages or program reference volume change.
- **Editor:** **Week nutrient summary** card beside the fertilizer × week grid; default week is **Week 1** (lowest `sortOrder`); **hovering** a week column header switches the card to that week; values update while the user **edits cell drafts** before commit.
- **Editor:** Panel shows nutrient **symbols** only and **mg** totals for the program reference volume; unavailable contributions (e.g. missing density) are surfaced without inventing numbers.
- **Out of scope:** Nutrient targets, optimization, formulation recommendations, duplicate program changes, new backup root collections.

## Capabilities

### New Capabilities

- `recipe-nutrient-delivery`: Calculation and aggregation rules for total element milligrams per recipe from dosages and snapshots; explicit unavailable handling; reusable outside the program editor.

### Modified Capabilities

- `domain-foundations`: Lift the prohibition on recipe nutrient totals; recipe persistence for `nutrientDeliveries`; recompute triggers and consistency with the engine.
- `nutrition-program-editor`: Layout with side summary panel, week hover sync, draft-driven live totals, default week selection.
- `local-data-and-backup`: `recipes` collection fields for persisted nutrient deliveries in export/import validation.

## Impact

- **Domain:** New module under `src/domain/` for delivery computation; extend `Recipe` type and validation; tests with numeric tolerance.
- **Application:** Recompute and persist deliveries on dosage revise, add/remove fertilizer, add/remove week, reference volume update, fertilizer replacement flows; optional exposure on `getNutritionProgramDetail`.
- **Infrastructure:** IndexedDB recipe store schema migration for `nutrientDeliveries`; backup envelope parsing.
- **Presentation:** `NutritionProgramDetailPage` layout, new panel component, spreadsheet week header hover wiring, draft merge for preview totals.
- **OpenSpec:** Remove obsolete “no recipe sum” limit; add delivery capability spec.