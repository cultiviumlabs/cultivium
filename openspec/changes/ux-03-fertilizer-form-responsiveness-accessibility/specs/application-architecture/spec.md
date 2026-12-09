# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Fertilizer registration sticky actions on small viewports
On `/fertilizers/new` and `/fertilizers/:id/edit`, primary form actions MUST remain reachable on viewports below the medium breakpoint without rendering duplicate Save or Cancel controls. A fixed bottom action area MUST respect safe-area insets, MUST NOT obscure form fields or field-level validation messages, and MUST preserve the existing desktop action placement at medium breakpoints and above.

#### Scenario: Mobile user saves after editing nutrients
- **GIVEN** the user is on the add-fertilizer screen on a viewport below the medium breakpoint
- **WHEN** the user scrolls within the nutrient composition section
- **THEN** Save and Cancel remain visible in a bottom action area
- **AND** the user can submit without scrolling past the full nutrient list

### Requirement: Fertilizer registration field-primary submit errors
When submit fails with an error mapped to a single fertilizer details field (including duplicate name), the UI MUST show the message on that field and MUST NOT show the same text in a separate form-level error alert. Form-level error alerts MUST be reserved for errors that are not fully described by field-level messages or that span multiple sections.

#### Scenario: Duplicate fertilizer name on create
- **WHEN** the user saves a new fertilizer whose name duplicates an existing product
- **THEN** the name field shows the duplicate-name message
- **AND** no form-level alert repeats that message

### Requirement: Fertilizer registration save loading affordance
While a fertilizer registration save is in progress, the UI MUST disable Save and Cancel appropriately, MUST indicate loading on the primary Save control, MUST set an accessible busy state on that control, and MUST NOT show a second redundant loading indicator elsewhere on the page for the same save operation.

#### Scenario: Save in progress on add fertilizer
- **WHEN** the user submits a valid new fertilizer
- **THEN** the Save control shows a saving label and loading state
- **AND** a separate page-level saving spinner is not shown

### Requirement: Fertilizer edit form focuses first validation error on submit
When client-side submit validation fails on `/fertilizers/:id/edit`, the UI MUST move focus to the first invalid field using the same ordering rules as the add-fertilizer screen and MUST announce that validation failed for assistive technologies.

#### Scenario: Missing name on edit submit
- **WHEN** the user clears the name and submits on edit fertilizer
- **THEN** the name field shows a validation message
- **AND** focus moves to the name field

### Requirement: Fertilizer registration page title copy
Fertilizer create and edit screens MUST use sentence-case page titles consistent with nutrient create and edit screens (`Add fertilizer`, `Edit fertilizer`) without changing domain terminology.

#### Scenario: Add fertilizer page title
- **WHEN** the user opens `/fertilizers/new`
- **THEN** the page heading reads `Add fertilizer`