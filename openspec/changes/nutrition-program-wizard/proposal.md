# Proposal: Nutrition program formulation wizard

## Why

Agronomists often have a trusted reference nutrition program and need to reproduce its **element mass profile** (milligrams per week) for **their own tank reference volume**, using a different set of available fertilizers or the same mix scaled up or down. Manual trial-and-error in the spreadsheet is slow and opaque. A guided wizard with a first, simple optimization algorithm (non-negative least squares) makes formulation repeatable while still showing acceptable error versus the reference.

## What Changes

- **New wizard flow** (ephemeral UI state only): select a **reference nutrition program**, enter **reference volume (L)** for the program to be created (defaulting to the reference program’s volume when selected), select **candidate fertilizers** (solids in grams, liquids in milliliters), choose a **formulation algorithm** from an accessible combobox, fill **algorithm-specific parameters** when declared, run calculation, review nutrient deltas and calculated dosages per week, then **create a new program** that mirrors the reference week structure, uses the wizard reference volume, and includes only fertilizers with positive calculated dosage.
- **Domain:** Pluggable formulation algorithms; **identity volume scaling** when candidate fertilizers exactly match a reference week’s dosed set (`x = x_ref × V_wiz / V_ref`); otherwise **NNLS** minimizing squared error on reference-target nutrients only, with non-negative quantities.
- **Targets:** Per week, nutrient targets are the reference program’s persisted **`nutrientDeliveries`** scaled linearly from the reference program’s `referenceVolume` to the wizard **reference volume (L)** (`targetMg = referenceAmountMg × wizardVolume / referenceVolume`). Coefficients and solves use the wizard volume. The reference program’s fertilizer list is not required as candidates.
- **Correctness checks:** **Identity path** when candidate fertilizer ids exactly equal the reference week’s positive-dose set MUST scale reference dosages by `V_wiz / V_ref` (not depend on NNLS uniqueness). Example: 2 mL @ 3 L (10 mg N) → 6 mL @ 9 L (30 mg N). **NNLS path** when candidates differ is best-effort on nutrient mg only.
- **Results UI:** Show reference, calculated, and difference per nutrient; surface nutrients present in the formulation but absent from the reference week target with a discrete non-color-only indicator; tolerate residual error without blocking creation.
- **Out of scope:** Persisting wizard form drafts; syncing wizard state to IndexedDB; advanced algorithms (cost minimization, bounded mixtures, global multi-week coupling); editing the reference program from the wizard; automatic creation without explicit user confirmation and program name.

## Capabilities

### New Capabilities

- `nutrition-program-wizard`: End-to-end wizard behavior, algorithm registry and parameters, calculation and comparison presentation, and creation of a new program from results.

### Modified Capabilities

- `domain-foundations`: Replace the historical prohibition on formulation optimization with explicit scope for the wizard and domain-side algorithm contracts (no wizard draft persistence).
- `application-architecture`: Register an English route for the wizard and entry from the programs list (navigation only).

## Impact

- **Domain:** New `nutrition-formulation` (or equivalent) module: coefficient matrix from existing recipe nutrient delivery math, NNLS solver, algorithm parameter schema, residual computation.
- **Application:** Load reference program detail; per week choose identity or NNLS; create program mirroring reference week count/labels (not fixed 12-week template when reference differs), `V_wiz`, and positive doses only.
- **Presentation:** New wizard page with stepper or stepped sections, algorithm combobox (ARIA listbox pattern), dynamic parameter fields, results tables reusing nutrient formatting conventions.
- **OpenSpec:** New capability spec; deltas to `domain-foundations` and `application-architecture`.
- **Dependencies:** Prefer pure TypeScript for NNLS (Lawson–Hanson) to avoid new runtime dependencies unless design review chooses a small numeric library.