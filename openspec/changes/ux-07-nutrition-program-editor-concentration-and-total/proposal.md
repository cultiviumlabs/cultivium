# Proposal: UX-07 — Concentration and total nutrient amount

## Why

The week nutrient summary shows element values in mg/L. Users with a defined reference batch volume often read those numbers as total nutrient mass in the batch. Presenting concentration and total batch mass side by side reduces misinterpretation without changing delivery calculations.

## What Changes

- **Editor:** Week nutrient summary shows each nutrient’s **concentration (mg/L)** and **total element mass (mg)** for the program reference batch when reference volume is valid.
- **Editor:** Column labels and short supporting copy distinguish the two measures; the total column references the reference volume in liters.
- **Editor:** When reference volume is missing, zero, negative, or non-numeric, keep showing mg/L where computable and explain that the batch total cannot be shown (no implied zero total).
- **Presentation model:** Expose batch totals from existing `aggregateRecipeNutrientDeliveries` results (no second nutrient engine).

## Out of Scope

- Nutrient targets, deficit/excess, optimization, new dosage rules, fertilizer composition changes, program metadata editing, week navigation changes, unrelated visual redesign.

## Capabilities

### Modified Capabilities

- `nutrition-program-editor`: Week nutrient summary presentation (concentration vs total batch mass, invalid volume handling).