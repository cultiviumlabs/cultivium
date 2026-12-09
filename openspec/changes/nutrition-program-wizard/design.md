# Design: Nutrition program formulation wizard

## Context

Cultivium aggregates recipe nutrient deliveries using rules where **cell quantity** is the total grams or milliliters added to the program **reference volume** batch (not an independent “per liter of product” dose). Delivery math is **linear in quantity** and **batch mg is invariant** when only reference volume changes if quantity scales proportionally; **mg/L** stays constant when the same nutrition profile is scaled to a larger tank.

This change adds a wizard that scales reference `nutrientDeliveries` to `V_wiz`, then either **replicates** reference doses by volume ratio (identity path) or **optimizes** with NNLS when candidates differ.

See `proposal.md` for motivation and scope boundaries.

## Goals / Non-Goals

**Goals:**

- Explicit domain problem statement (A, b, x, units) shared by tests and UI.
- **Identity scaling path** when candidate fertilizers exactly match the reference week’s dosed fertilizers: `x_j = x_ref_j × (V_wiz / V_ref)` with no NNLS call required for correctness.
- **NNLS path** when the candidate set differs (subset, superset, or disjoint mix): minimize squared error on reference-target nutrients only.
- Per-week processing; create program with `referenceVolume = V_wiz`, week structure copied from reference (not always 12 weeks).
- Domain tests for identity replay, volume scaling (3 L → 9 L), and NNLS on alternate candidates.

**Non-Goals:**

- Persisting wizard drafts; cross-week coupled optimization; guaranteeing unique NNLS doses when columns are dependent; matching historical doses when catalog composition drifted from reference snapshots (identity path uses **reference week dosage quantities**, not re-optimized catalog columns).

## Mathematical model

### Units and notation

| Symbol | Meaning |
|--------|---------|
| `V_ref` | Reference program `referenceVolume` (L) |
| `V_wiz` | Wizard reference volume (L) for the program to be created |
| `x_j` | Planning quantity for fertilizer *j* in the **batch of `V_wiz` liters** (g or mL), same semantics as spreadsheet cells |
| `A[i,j]` | Milligrams of nutrient *i* delivered in the `V_wiz` batch when fertilizer *j* has quantity **1** (one gram or one milliliter) in that batch, computed via `computeDosageNutrientDeliveries(V_wiz, { quantity: 1, ... })` |

**Invariant (same profile, different tank):** If reference week uses doses `x_ref` at `V_ref` with deliveries `b_ref`, then scaled doses `x = x_ref × (V_wiz / V_ref)` at `V_wiz` yield batch nutrients `b = b_ref × (V_wiz / V_ref)` and the same mg/L concentrations as the reference.

### Target vector **b**

For each reference week *w*, after refreshing `nutrientDeliveries` when needed:

- Rows indexed by `nutrientId` present in that week’s `nutrientDeliveries`.
- `b_i = amountMg_i × (V_wiz / V_ref)`.

Nutrients that appear only in candidate compositions but **not** in reference deliveries for that week are **not** rows in **b** for NNLS (v1). They may appear in the fitted mix and in the UI as **extra** nutrients.

### Optimization (NNLS path only)

\[
\min_{x \ge 0} \| A x - b \|_2^2
\]

- **A** has one column per **selected candidate** fertilizer (v1: at most one column per `fertilizerId`; aggregate if multiple dosages per fertilizer exist in reference, use summed reference quantity for identity and single column per id for NNLS).
- Equal weight on all rows in **b** (v1): large-mg macronutrients dominate residuals over trace elements; acceptable for v1; document in UI help.
- `zeroDoseThreshold` applies per planning unit (g or mL) after solve.

NNLS does **not** promise recovering reference doses when extra candidates exist or columns are linearly dependent; it minimizes nutrient error only.

### Identity scaling path

When **all** of the following hold for week *w*:

1. The set of selected candidate `fertilizerId`s equals the set of fertilizers with positive reference dosage in week *w* (same members, no extras, none missing).
2. Reference week dosages are loaded (quantities `x_ref_j` at `V_ref`).

Then the wizard MUST set calculated quantities without NNLS:

- `x_j = x_ref_j × (V_wiz / V_ref)` for each fertilizer *j* in that set.
- Fitted nutrients equal **b** (within delivery-engine tolerance) when recomputed from `x` at `V_wiz`.

This path covers “apply my reference program to my 9 L reservoir” and the canonical 2 mL @ 3 L → 6 mL @ 9 L example. NNLS remains available when the user selects the same algorithm but the identity preconditions fail (for example added FertC).

**Coefficient note:** Building **A** at `V_wiz` with `quantity: 1` is equivalent to scaling reference coefficients for linear nutrients; identity path avoids relying on NNLS uniqueness.

### Unavailable nutrients

If a nutrient is unavailable for every candidate column in a week, exclude that row from NNLS and show English unavailable state in the comparison table. If unavailable for some columns only, exclude the row from NNLS or block calculate with a clear message (v1: **block calculate** for that week when any **target** nutrient in **b** is unavailable across all candidates).

## Decisions

### Wizard reference volume

`V_wiz` defaults from selected reference program; editable until the user runs calculate. Changing `V_wiz` or candidates after a run invalidates the previous result until the user calculates again. Created program stores `V_wiz`.

### Snapshots for NNLS columns

NNLS columns use **current** catalog composition and package physics (same as adding fertilizer to a program). Identity path uses **reference dosage quantities**, not re-solved catalog columns. If catalog drifted, identity still reproduces scaled **reference doses**; nutrient fit may differ slightly when verified via replay delivery engine.

### Week structure on create

Add weeks to the new program matching reference `label` and `sortOrder` count (do not use `DEFAULT_PROGRAM_WEEK_COUNT` alone when reference has fewer or more weeks).

### Routing

Register static route `/programs/wizard` **before** `/programs/:programId` so `wizard` is not parsed as a program id.

### Algorithm registry

NNLS exposes `zeroDoseThreshold` (default `0.001` in planning units). Future algorithms add parameters via `FieldSpec`.

### UI comparison columns

Target mg (scaled batch), calculated mg, delta mg, and mg/L derived as `amountMg / V_wiz` for agronomic readability.

## Risks / Trade-offs

- **[Risk] NNLS ignores micronutrients in practice** → v1 equal weights; show mg/L column; future weighted NNLS parameter.
- **[Risk] User adds candidates expecting replay** → UI explains identity path requires exact fertilizer set match; extras trigger NNLS.
- **[Risk] Dependent fertilizer columns** → multiple mixes same nutrient vector; show residual; do not claim dose uniqueness.

## Domain test fixtures (normative)

1. **Scale:** `V_ref=3`, week1: 2 mL FertA → 10 mg N; `V_wiz=9`, candidates `{FertA}` only → target 30 mg N, dose 6 mL (identity).
2. **Replay:** Same fertilizer set as reference week, `V_wiz=V_ref` → doses equal reference (identity).
3. **Superset:** Reference `{A,B}`, candidates `{A,B,C}` → NNLS; doses need not match reference.
4. **Linear invariance:** `quantity=1` column at `V_wiz` implies dose scales with `V_wiz/V_ref` for fixed mg/L profile.

## Open Questions

- None blocking v1.