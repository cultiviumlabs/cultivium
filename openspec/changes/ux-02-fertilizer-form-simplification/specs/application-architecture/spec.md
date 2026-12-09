# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Fertilizer registration nutrient grouping
The fertilizer registration form (create and edit) MUST display nutrient composition rows for N, P, K, Ca, and Mg in a primary visible group. All other catalog nutrients MUST appear in a collapsible section titled in English “Micronutrients and other nutrients”, showing the count of nutrients in that section. Disclosure MUST be operable by keyboard. Nutrient row order, identifiers, and the rule that only values greater than zero are persisted MUST NOT change.

#### Scenario: Macronutrients visible by default
- **WHEN** the user opens fertilizer registration with a loaded nutrient catalog
- **THEN** N, P, K, Ca, and Mg composition rows are visible without expanding a disclosure

#### Scenario: Additional nutrients in disclosure
- **WHEN** the catalog contains nutrients beyond N, P, K, Ca, and Mg
- **THEN** those rows are available under “Micronutrients and other nutrients” with an accurate count in the summary

### Requirement: Fertilizer registration package and composition copy
User-visible copy on fertilizer create and edit MUST describe solids using package quantity in grams with synchronized net weight, liquids using package quantity in milliliters and net weight in grams, and nutrient composition as mass/mass percent (% m/m). Copy MUST NOT describe solid package quantity as volume.

#### Scenario: Solid package copy
- **WHEN** physical state is Solid
- **THEN** helper or section text explains package quantity is in grams and net weight matches automatically

#### Scenario: Liquid package copy
- **WHEN** physical state is Liquid
- **THEN** helper or section text explains package quantity in mL and net weight in grams

### Requirement: Fertilizer registration P and K chemical form guidance
For phosphorus and potassium rows with a chemical-form choice, the UI MUST show English guidance that the form on the product label may be elemental or oxide (P or P₂O₅; K or K₂O). When a percent greater than zero is entered, the UI MAY show a normalized concentration preview computed by existing domain normalization, without changing default chemical forms.

#### Scenario: P chemical form helper
- **WHEN** the user edits a phosphorus row with multiple chemical forms
- **THEN** guidance about P vs P₂O₅ on the label is visible near the control

### Requirement: Fertilizer registration required field labeling
Required fertilizer detail fields (name, physical state, package quantity, net weight) MUST be marked consistently. Optional fields (description, nutrient composition entries) MUST be labeled as optional in helper or section text. Nutrient composition MUST NOT be marked required.

#### Scenario: Required details marked
- **WHEN** the user views fertilizer details
- **THEN** required fields are visibly indicated and match submit validation

### Requirement: Fertilizer composition sum informational warning
When the sum of valid entered nutrient percentages exceeds 100%, the registration form MUST show an informational English warning that is distinct from field validation errors, MUST update as values change, and MUST NOT block saving.

#### Scenario: Sum above 100 shows warning
- **WHEN** valid entered percentages sum to more than 100
- **THEN** an informational warning appears suggesting comparison with the product label

#### Scenario: Sum warning does not block save
- **WHEN** the sum warning is shown and all validation passes
- **THEN** the user can still save the fertilizer