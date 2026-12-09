# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Add fertilizer form physical state unit review
When the user changes `physicalState` on the add-fertilizer screen while `packageQuantityValue` already contains a non-empty value, the UI MUST inform the user that the package unit label changed (grams versus milliliters), MUST instruct the user to verify the quantity against the product label, MUST focus the package quantity field, and MUST NOT change the numeric package quantity value. Domain validation and persistence rules MUST remain unchanged.

#### Scenario: Switch solid to liquid with existing package quantity
- **GIVEN** the user is on `/fertilizers/new` with physical state Solid and package quantity `1000`
- **WHEN** the user changes physical state to Liquid
- **THEN** the package quantity field still shows `1000`
- **AND** the UI shows English messaging that the unit is now milliliters and the value was not converted
- **AND** keyboard focus moves to the package quantity field

#### Scenario: Switch liquid to solid with existing package quantity
- **GIVEN** the user is on `/fertilizers/new` with physical state Liquid and package quantity `946`
- **WHEN** the user changes physical state to Solid
- **THEN** the package quantity field still shows `946`
- **AND** the UI prompts review against the label with unit grams
- **AND** focus moves to the package quantity field

### Requirement: Add fertilizer form blocks save on nutrient catalog failure
When the nutrient catalog cannot be loaded on the add-fertilizer screen, the UI MUST show the failure, MUST keep a retry action, MUST disable save until the catalog loads successfully or the user leaves the screen, and MUST explain in English why save is unavailable. When the catalog loads successfully, the user MUST still be allowed to save a fertilizer with no composition declarations.

#### Scenario: Catalog load fails
- **WHEN** loading the nutrient catalog fails on `/fertilizers/new`
- **THEN** the user sees an error message and can retry
- **AND** the save control is disabled
- **AND** the user sees why saving is unavailable

#### Scenario: Catalog loads and user saves without composition
- **WHEN** the nutrient catalog has loaded successfully
- **AND** the user completes required fertilizer details without entering nutrient percentages
- **THEN** the user can save the fertilizer

### Requirement: Add fertilizer form focuses first validation error on submit
When submit validation fails on `/fertilizers/new`, the UI MUST keep field-level error messages, MUST move focus to the first invalid field in tab order (details fields before nutrient composition rows), MUST scroll that field into view when possible, and MUST support keyboard navigation to remaining errors.

#### Scenario: Missing name on submit
- **WHEN** the user submits without a fertilizer name
- **THEN** the name field shows a validation message
- **AND** focus moves to the name field

#### Scenario: Nutrient percent error on submit
- **WHEN** required details are valid and a nutrient percentage is invalid
- **THEN** the nutrient field shows a validation message
- **AND** focus moves to that nutrient percentage input

### Requirement: Add fertilizer success flash on list
After a fertilizer is created successfully from `/fertilizers/new`, the application MUST navigate to `/fertilizers` and MUST pass a `flashMessage` in location state using the same pattern as nutrient creation and fertilizer edit success flows.

#### Scenario: Successful create shows flash
- **WHEN** the user saves a new fertilizer successfully
- **THEN** the application navigates to `/fertilizers`
- **AND** the fertilizers list shows a success flash message in English