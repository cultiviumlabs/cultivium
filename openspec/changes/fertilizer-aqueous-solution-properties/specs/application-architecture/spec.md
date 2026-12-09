# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Fertilizer registration optional aqueous-solution fields
The fertilizer registration form (create and edit) MUST offer optional inputs for water solubility at 20 °C (g/L, whole number), pH of a 1% aqueous solution, and electrical conductivity of a 1 g/L or 1 mL/L aqueous solution (μS/cm, whole number). Labels or helper text MUST state units and that fields are optional. Validation errors MUST appear adjacent to the field. Saving MUST remain possible when all three are empty.

#### Scenario: Optional fields empty on save
- **WHEN** the user saves a valid fertilizer without filling aqueous-solution fields
- **THEN** the save succeeds
- **AND** no aqueous-solution values are persisted

#### Scenario: Solubility hidden for liquids
- **WHEN** physical state is Liquid
- **THEN** the water solubility input is not shown
- **AND** the user can still enter pH and conductivity

#### Scenario: Solubility shown for solids
- **WHEN** physical state is Solid
- **THEN** the water solubility input is available
- **AND** its label or helper indicates g/L at 20 °C

#### Scenario: Invalid integer shows field error
- **WHEN** the user enters a non-whole number for solubility or conductivity and submits
- **THEN** the form shows an English error on that field
- **AND** the save does not proceed

### Requirement: Fertilizer registration physical state clears solid-only solubility
When the user changes physical state from Solid to Liquid on the registration form, any in-progress water solubility value MUST be cleared before save so a liquid record is not submitted with solubility.

#### Scenario: Switch to liquid clears solubility
- **WHEN** the user entered water solubility while state was Solid
- **AND** the user changes physical state to Liquid
- **THEN** the solubility field is cleared in the form
- **AND** a subsequent save does not persist solubility