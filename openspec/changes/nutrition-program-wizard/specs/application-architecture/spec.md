# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Formulation wizard route

The application MUST expose a dedicated client route for the nutrition program formulation wizard using an English path segment, `/programs/wizard`. The route MUST be registered in the application router **before** the parameterized program detail route `/programs/:programId` so that `wizard` is not interpreted as a program identifier.

#### Scenario: Navigate to wizard by URL
- **WHEN** the user opens `/programs/wizard`
- **THEN** the formulation wizard screen loads without requiring a program id parameter

#### Scenario: Wizard path not treated as program id
- **WHEN** the user navigates to `/programs/wizard`
- **THEN** the application does not load the nutrition program detail screen for an id `wizard`

### Requirement: Programs list entry to wizard

The nutrition programs list screen MUST provide a visible navigation action to the formulation wizard route. The action label MUST be in English.

#### Scenario: Open wizard from programs list
- **WHEN** the user activates the formulation wizard entry on the programs list
- **THEN** the application navigates to `/programs/wizard`