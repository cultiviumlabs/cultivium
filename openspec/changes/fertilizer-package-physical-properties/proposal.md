# Proposal: Fertilizer package physical properties

## Why

Users cannot reliably relate fertilizer composition labels (especially % mass/mass) to planned doses in mL or g when they must guess a single density number. Package net weight and fill volume are what appear on product labels; deriving density from them avoids fictional values for solids and keeps mass–volume conversions traceable. The nutrient delivery engine already runs during program editing but still depends on user-entered density and a solid-product shortcut (fixed 1 g/L), which conflicts with agronomic reality and the examples in this change.

## What Changes

- **BREAKING:** Remove user-entered `densityValue` / `densityUnit` from the fertilizer entity and backup contract. Replace with mandatory `physicalState`, `packageQuantityValue`, `packageQuantityUnit` (`ML` for liquids, `G` for solids), and `netWeightGrams`.
- **Domain:** Derive liquid density in g/L as `netWeightGrams / packageQuantityValue * 1000` when `physicalState` is `LIQUID` and both inputs are valid. Solids MUST NOT persist or use a fictional density; `netWeightGrams` MUST equal `packageQuantityValue` and track it automatically.
- **Domain:** Refactor concentration conversion and recipe nutrient delivery to use derived density only when mass↔volume is required; keep direct g/L and mg/L paths unchanged; preserve P₂O₅ / K₂O normalization.
- **Snapshots:** Capture package physical fields (and optionally derived g/L for liquids) at dosage capture time instead of optional density pair alone.
- **IndexedDB / backup:** Schema migration with explicit handling for legacy fertilizers that cannot be reconstructed (user must complete registration; no silent invention of package size).
- **UI:** Fertilizer registration shows Physical state, Package quantity (mL or g), Net weight (g); net weight read-only for solids; derived density shown read-only for liquids only.
- **Tests:** Normative scenarios from the product request (946 mL / 1070 g / 2 % m/m N liquid; 1000 g solid; density derivation; migration flags).

## Capabilities

### New Capabilities

- `recipe-nutrient-delivery`: Delivery engine rules that consume snapshot package physics and derived density (formalizes behavior introduced in `week-nutrient-summary-panel` if not yet archived to main specs).

### Modified Capabilities

- `domain-foundations`: Fertilizer physical model, planning unit derivation, snapshot capture fields, concentration conversion inputs, migration policy, acceptance formulas.
- `local-data-and-backup`: `fertilizers` and `dosageSnapshots` JSON fields and import validation.
- `nutrition-program-editor`: Live nutrient preview during cell editing must use refactored engine and surface missing package physics like missing density today.

## Impact

- **Domain:** `fertilizers/fertilizer.ts`, `density-grams-per-liter` (or successor), `concentration-conversion.ts`, `compute-recipe-nutrient-delivery.ts`, `build-dosage-snapshot.ts`, planning quantity unit.
- **Application:** Fertilizer create/update use cases, backup validation, nutrient recompute paths.
- **Infrastructure:** IndexedDB fertilizer records, schema version bump, migration report; backup export/import.
- **Presentation:** `fertilizer-registration-form-fields.tsx`, form models, list display; week summary / spreadsheet preview wiring unchanged in contract only.
- **OpenSpec:** Supersedes density-centric fertilizer requirements in main `domain-foundations`; aligns implementation drift (`physicalState`, `G_PER_L`) with normative contract.