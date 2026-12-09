# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Spreadsheet layout fertilizer rows by week columns
The program detail screen MUST render one spreadsheet-style grid. Column headers MUST be week labels ordered by ascending `sortOrder`. Row headers MUST show fertilizer names for every fertilizer included in the program plan. Each body cell MUST be the intersection of one fertilizer row and one week column. Week column header cells MUST be interactive controls (not plain static text) that open week management. Fertilizer names in the sticky first column MUST be plain text (or navigation links when the application supports fertilizer detail navigation). They MUST NOT open fertilizer removal. Each fertilizer row MUST provide a separate explicit remove control that is keyboard accessible and discoverable (for example icon button with tooltip).

#### Scenario: Open program with default weeks
- **GIVEN** a newly created program with weeks labeled Week 1 through Week 12
- **WHEN** the user opens the program detail screen
- **THEN** twelve week columns appear in order
- **AND** no fertilizer rows appear until the user adds fertilizers

#### Scenario: No separate remove action rows above grid
- **WHEN** the user views the program detail screen with weeks and fertilizers in the plan
- **THEN** the UI MUST NOT show a row of per-week remove buttons above the spreadsheet
- **AND** the UI MUST NOT show a row of per-fertilizer remove buttons above the spreadsheet

### Requirement: Spreadsheet-style cell editing
Each body cell MUST be editable as a numeric field without opening a blocking full-screen dialog. The user MUST be able to change a value and commit with keyboard confirmation (for example Enter) or by leaving the cell (blur). The grid MUST support moving between adjacent cells with keyboard navigation (for example Tab and arrow keys) when focus is inside the grid. Before persistence, the UI MUST validate the draft amount: non-finite values and negative values MUST be rejected with an English inline message on the affected cell, `aria-invalid` when applicable, and MUST NOT be treated as successfully saved. Zero and empty drafts MUST remain valid per domain dosage rules. When persistence fails after valid input, the UI MUST show an English error on the cell when possible and MUST NOT show success feedback. The user MUST be able to correct the value or press Escape to restore the last committed amount without losing grid position.

#### Scenario: Edit cell in place
- **WHEN** the user types a new amount in a week column for a fertilizer row and commits
- **THEN** the value persists through application use cases
- **AND** the spreadsheet remains visible throughout

#### Scenario: Reject invalid dosage
- **WHEN** the user enters a non-finite or negative amount in a cell and commits
- **THEN** an English validation message appears on that cell
- **AND** the previously committed amount remains stored
- **AND** the invalid draft is not shown as saved

#### Scenario: Restore committed dosage with Escape
- **GIVEN** a cell with committed amount 5
- **WHEN** the user edits the cell to an invalid value and presses Escape
- **THEN** the cell displays 5 again
- **AND** any inline validation message for that cell is cleared

### Requirement: Remove fertilizer from program plan
The user MUST be able to remove a fertilizer row from the program plan using the explicit remove control on that row. Removal MUST open a confirmation dialog. Removal MUST require explicit confirmation when it would delete persisted dosages. After removal, the fertilizer MUST no longer appear as a row. Activating the fertilizer name alone MUST NOT start removal.

#### Scenario: Confirm remove fertilizer row
- **WHEN** the user activates the row remove control and confirms removal
- **THEN** row F and its week dosages are removed from the program plan
- **AND** the confirmation dialog explains that week dosages for that fertilizer will be deleted

#### Scenario: Fertilizer name does not remove
- **WHEN** the user activates only the fertilizer name text in the row header
- **THEN** the remove confirmation dialog does not open