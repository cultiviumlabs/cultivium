# Tasks

## 1. Domain model and derived density

- [x] 1.1 Replace fertilizer `densityValue`/`densityUnit` with `physicalState`, package quantity fields, `netWeightGrams`, and `physicalPropertiesStatus` in `fertilizer.ts` — verify `fertilizer.test.ts` covers solid coupling, liquid derivation, and validation errors.
- [x] 1.2 Add `resolveDerivedDensityGramsPerLiter` from package physics and remove solid fictional 1 g/L — verify unit tests for 946 mL / 1070 g → 1131.078 g/L and undefined when `NEEDS_REGISTRATION`.
- [x] 1.3 Refactor `concentration-conversion.ts` to accept package physics input — verify existing `fertilizer-composition.test.ts` g/L↔mg/L and % m/m cases still pass with derived density.

## 2. Snapshots and delivery engine

- [x] 2.1 Capture package physics on `build-dosage-snapshot` and stop persisting density pair — verify `dosage-snapshots.test.ts` asserts snapshot fields.
- [x] 2.2 Refactor `compute-recipe-nutrient-delivery.ts` to use snapshot package physics (single code path) — verify normative N scenarios (21400 mg package, ~22.62156 mg/mL, ~226.22 mg per 10 mL liquid; 20 mg/g and 100 mg per 5 g solid) in `compute-recipe-nutrient-delivery.test.ts`.
- [x] 2.3 Wire application recompute and week-summary preview to unchanged public entry points — verify existing nutrition program tests still pass.

## 3. Persistence, migration, backup

- [x] 3.1 Bump IndexedDB schema; migrate fertilizers to new fields with `NEEDS_REGISTRATION` when package cannot be inferred — verify migration test and English report for incomplete records.
- [x] 3.2 Update `validate-backup-envelope.ts` and export gateway for new fertilizer/snapshot fields — verify `indexeddb-local-backup-gateway.test.ts` round-trip without density keys.
- [x] 3.3 Update `fertilizer-record.ts` load path to stop defaulting liquid density to 1 — verify persistence test reload preserves package fields.

## 4. Presentation — fertilizer registration

- [x] 4.1 Replace Density (g/L) with Package quantity, Net weight, and read-only derived density; map standard nutrient % to `PERCENT_MASS_MASS` from `physicalState` (no m/v selector) — verify `new-fertilizer-form-model.test.ts` and `EditFertilizerPage.test.tsx` for solid auto net weight, disabled net weight on solids, and persisted base.
- [x] 4.1b Reject create/update save when package physics incomplete (`COMPLETE` only) — verify domain and form validation tests.
- [x] 4.2 Show `NEEDS_REGISTRATION` state on list/detail — verify `FertilizersPage.test.tsx` surfaces incomplete fertilizers.
- [x] 4.3 Handle physical-state switch without silent numeric conversion — verify form model test for cleared/unchanged policy.

## 5. Integration and stoichiometry regression

- [x] 5.1 Preserve P₂O₅ and K₂O normalization in delivery tests — verify at least one stoichiometric case in `compute-recipe-nutrient-delivery.test.ts` or `fertilizer-composition.test.ts` after refactor.
- [x] 5.2 Run full Vitest suite for domain/application/presentation nutrition and fertilizer modules — verify CI-green locally.

## Workflow follow-up

- Archive `week-nutrient-summary-panel` before or reconcile duplicate `recipe-nutrient-delivery` Purpose when archiving both changes.
- After product confirms open questions in `design.md`, adjust form defaults (% m/m vs % m/v) if required in a follow-up task group.
- Archive this change and sync main specs after implementation review and user approval of this proposal.