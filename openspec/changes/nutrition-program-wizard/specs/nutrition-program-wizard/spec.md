# Spec Delta: nutrition-program-wizard

## Purpose

Lets users build a new nutrition program by matching the per-week element milligram profile of a reference program, scaled to a user-defined reference volume (L), using candidate fertilizers and a selectable formulation algorithm.

## ADDED Requirements

### Requirement: Ephemeral wizard session

The formulation wizard MUST hold user selections and algorithm parameter values only in client memory for the active wizard session. The system MUST NOT persist wizard form state to IndexedDB or backup export collections. Leaving the wizard route or reloading the page MUST discard in-progress wizard data.

#### Scenario: Reload discards wizard input
- **WHEN** the user has selected a reference program and candidates but has not created a program
- **AND** the user reloads the browser tab on the wizard route
- **THEN** the wizard opens with empty selections

### Requirement: Reference program selection

The wizard MUST let the user choose exactly one existing nutrition program as the reference. Nutrient targets MUST be derived only from that program’s persisted per-week `nutrientDeliveries`. The wizard MUST NOT require selecting the reference program’s fertilizers.

#### Scenario: Targets from deliveries not fertilizer list
- **GIVEN** reference program R with week W1 whose recipe has `nutrientDeliveries` listing N and P amounts in mg
- **WHEN** the user selects R and runs calculation for week W1
- **THEN** the optimizer uses scaled mg targets as defined in the reference volume scaling requirement
- **AND** candidate fertilizers unrelated to R may still be used

### Requirement: Wizard reference volume liters

The wizard MUST provide **Reference volume (L)** for the program to be created. The value MUST be finite and strictly positive. When the user selects a reference program, the field MUST default to that program’s `referenceVolume` and MUST remain editable until calculation runs.

#### Scenario: Default volume from reference program
- **WHEN** the user selects reference program R with `referenceVolume` 100 L
- **THEN** the wizard reference volume field shows 100
- **AND** the user may change it before calculating

### Requirement: Reference volume scaling of nutrient targets

Let `V_ref` be the reference program `referenceVolume` and `V_wiz` the wizard reference volume in liters. For each week, each reference `amountMg` in `nutrientDeliveries` MUST be scaled to the target `amountMg × (V_wiz / V_ref)`. Coefficient columns for NNLS MUST use `quantity` 1 (one planning unit in the batch) at `V_wiz`. The created program MUST persist `referenceVolume = V_wiz`.

#### Scenario: Coefficient uses batch quantity one
- **GIVEN** wizard `V_wiz` 9 L and liquid candidate FertA
- **WHEN** the system builds the NNLS column for FertA
- **THEN** the column uses one milliliter in the 9 L batch semantics consistent with the program spreadsheet

#### Scenario: Triple batch volume triples targets and liquid dose
- **GIVEN** reference program with `V_ref` 3 L and week 1 delivering 10 mg N from 2 mL of liquid FertA at that volume
- **AND** wizard `V_wiz` is 9 L
- **AND** FertA is the only candidate
- **WHEN** calculation completes for week 1
- **THEN** the scaled target for N is 30 mg
- **AND** the calculated dose for FertA is 6 mL

#### Scenario: Same volume preserves reference milligrams
- **GIVEN** wizard `V_wiz` equals reference `V_ref`
- **WHEN** calculation runs for a week
- **THEN** scaled nutrient targets equal the reference week `nutrientDeliveries` amounts in mg

### Requirement: Candidate fertilizer selection

The user MUST be able to select one or more registered fertilizers as formulation candidates. Each candidate MUST meet the same eligibility rules as adding a fertilizer to a program plan (non-archived, valid composition, complete package physics). Ineligible fertilizers MUST NOT be selectable or MUST be rejected with an English user-facing explanation.

#### Scenario: Archived fertilizer not usable
- **WHEN** fertilizer F is archived
- **THEN** F is not offered as a wizard candidate
- **OR** attempting to include F shows an error that archived fertilizers cannot be used

### Requirement: Algorithm selection combobox

The wizard MUST provide an algorithm selector implemented as an accessible combobox pattern (button trigger with listbox, keyboard parity). The initial release MUST register **Non-negative least squares (NNLS)** as a selectable algorithm. Additional algorithms MAY appear as disabled options labeled as not yet available.

#### Scenario: NNLS available
- **WHEN** the user opens the algorithm control
- **THEN** NNLS is a selectable option
- **AND** the control exposes expanded/collapsed state to assistive technologies

### Requirement: Algorithm-specific parameters

Each registered algorithm MUST declare zero or more numeric parameters (label, default, optional min/max). When the user selects an algorithm, the wizard MUST render input fields for that algorithm’s parameters with defaults applied. Changed parameters MUST affect the next calculation only within the current session.

#### Scenario: NNLS zero dose threshold
- **GIVEN** NNLS declares parameter `zeroDoseThreshold` with a positive default
- **WHEN** the user runs calculation with a custom threshold
- **THEN** displayed dosages and created program quantities treat values below the threshold as zero

### Requirement: Identity scaling when candidates match reference week

For a reference week, when the selected candidate fertilizer id set equals exactly the set of fertilizers with positive reference dosage that week, the system MUST calculate doses by scaling reference quantities: `quantity_wiz = quantity_ref × (V_wiz / V_ref)` per fertilizer. The system MUST NOT require NNLS for that week to satisfy scaled nutrient targets within delivery-engine tolerance.

#### Scenario: Triple batch volume triples liquid dose without NNLS dependency
- **GIVEN** reference week 1 with only FertA at 2 mL and `V_ref` 3 L delivering 10 mg N
- **AND** candidates are exactly FertA
- **AND** wizard `V_wiz` is 9 L
- **WHEN** calculation completes
- **THEN** calculated FertA dose is 6 mL
- **AND** fitted N is 30 mg in the batch

#### Scenario: Same fertilizer set same volume
- **GIVEN** reference week dosages for fertilizers A and B at `V_ref`
- **AND** candidates are exactly A and B
- **AND** `V_wiz` equals `V_ref`
- **WHEN** calculation completes
- **THEN** calculated quantities equal reference quantities for A and B

#### Scenario: Extra candidate triggers optimization path
- **GIVEN** reference week uses only A and B
- **AND** candidates are A, B, and C
- **WHEN** calculation completes
- **THEN** the system uses NNLS for that week
- **AND** doses are not required to match reference doses for A and B

### Requirement: NNLS objective uses reference target nutrients only

When NNLS runs, rows in the least-squares objective MUST be only nutrients present in that week’s scaled reference `nutrientDeliveries`. Nutrients contributed only by candidates and absent from reference deliveries MUST NOT be assigned zero targets inside NNLS. Those nutrients MAY appear in results as extra nutrients.

#### Scenario: Extra nutrient not in squared error
- **GIVEN** reference week targets list only N and P
- **AND** candidate fertilizer supplies boron
- **WHEN** NNLS completes
- **THEN** boron is not a row in the NNLS target vector
- **AND** boron may still appear in the calculated nutrient table

### Requirement: Per-week formulation

For each week in the reference program, the system MUST compute doses independently using the identity path or NNLS per the rules above. NNLS quantities MUST be greater than or equal to zero.

#### Scenario: Weeks computed independently
- **GIVEN** reference weeks W1 and W2 with different `nutrientDeliveries`
- **WHEN** calculation completes
- **THEN** W1 and W2 may have different calculated fertilizer quantities

### Requirement: Invalidate results when inputs change

After a successful calculation, changing reference program, candidate selection, wizard reference volume, or algorithm parameters MUST invalidate the prior result until the user runs calculate again. The UI MUST NOT create a program from stale results.

#### Scenario: Volume change requires recalculate
- **WHEN** the user changes wizard reference volume after a calculation
- **THEN** the wizard indicates results are out of date or clears them
- **AND** creation uses values only after a new calculation

### Requirement: Nutrient comparison with tolerated error

After calculation, for the selected preview week, the wizard MUST show each targeted nutrient with scaled target mg (for `V_wiz`), calculated mg, delta mg, and concentration mg/L derived from batch mg and `V_wiz`. Residual error MUST NOT block the user from reviewing results or creating a program when NNLS was used.

#### Scenario: Non-zero residual still reviewable
- **WHEN** calculated mg for nutrient K differs from the scaled target mg
- **THEN** the UI shows both values and the difference
- **AND** the user can proceed to create program

### Requirement: Block calculate when target nutrient unavailable

When any nutrient in the scaled reference target set cannot be contributed by any selected candidate for that week (delivery engine unavailable), the wizard MUST block calculation for that week and MUST show an English message naming the affected nutrient or fertilizer gap.

#### Scenario: Missing contributor for target nutrient
- **GIVEN** reference week targets include Ca
- **AND** no candidate composition can supply Ca at `V_wiz`
- **WHEN** the user runs calculate
- **THEN** calculation does not produce doses for that week
- **AND** the user sees which target is unreachable

### Requirement: Extra nutrients indicator

If a calculated result includes a nutrient with positive fitted mass that is not present in that week’s reference `nutrientDeliveries`, the wizard MUST list that nutrient and MUST indicate it is outside the reference profile using text and a discrete icon (not color alone).

#### Scenario: Nutrient only from candidate mix
- **GIVEN** reference week target lists N and P only
- **AND** a candidate fertilizer contributes significant S
- **WHEN** calculation completes
- **THEN** S appears in the comparison with an indicator that it was not in the reference target set

### Requirement: Calculated dosage preview

The wizard MUST show calculated planning quantities per candidate fertilizer for the preview week (grams for solids, milliliters for liquids) using each fertilizer’s planning unit. Fertilizers with quantity at or below the active zero threshold MUST be shown as zero or omitted from the positive-dose summary consistently before creation.

#### Scenario: Liquid unit milliliters
- **GIVEN** liquid candidate L
- **WHEN** the preview lists a positive dose for L
- **THEN** the amount is labeled in milliliters

### Requirement: Create program from wizard results

The wizard MUST provide an explicit control to create a new nutrition program after calculation. Creation MUST prompt for program name and optional description.

#### Scenario: Create requires program name
- **WHEN** the user confirms creation without a valid program name
- **THEN** the wizard shows validation feedback and does not create a program

### Requirement: Created program volume and weeks

The new program MUST use the wizard reference volume (L). It MUST copy the reference program week structure (`label`, `sortOrder`).

#### Scenario: Mirror reference weeks
- **GIVEN** reference program with weeks Week 1 through Week 8
- **WHEN** the user creates a program from the wizard with reference volume 9 L
- **THEN** the new program has eight weeks with matching labels and order
- **AND** stores reference volume 9 L

### Requirement: Created program fertilizer plan

The system MUST add to the plan and persist dosages only for fertilizers whose calculated quantity exceeds the zero threshold in at least one week. Fertilizers never above the threshold MUST NOT be added to the program plan.

#### Scenario: Omit unused fertilizer
- **GIVEN** candidates A and B where only A receives positive doses
- **WHEN** the user confirms program creation
- **THEN** the new program plan includes A only
- **AND** week columns receive the calculated quantities for A

### Requirement: English wizard copy

All wizard titles, labels, help text, errors, and button labels MUST be in English, consistent with the application language policy.

#### Scenario: Error message language
- **WHEN** calculation fails because no eligible candidates were selected
- **THEN** the message shown to the user is in English