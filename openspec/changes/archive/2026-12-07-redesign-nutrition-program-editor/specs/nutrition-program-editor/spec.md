# Spec Delta: nutrition-program-editor

## Purpose

Defines the nutrition program detail screen as an Excel-like spreadsheet: fertilizer rows, week columns, cell amounts in the fertilizer’s planning unit, and a single program-wide reference volume in liters.

## ADDED Requirements

### Requirement: Spreadsheet layout fertilizer rows by week columns
The program detail screen MUST render one spreadsheet-style grid. Column headers MUST be week labels ordered by ascending `sortOrder`. Row headers MUST be fertilizer names for every fertilizer included in the program plan. Each body cell MUST be the intersection of one fertilizer row and one week column.

#### Scenario: Open program with default weeks
- **GIVEN** a newly created program with weeks labeled Week 1 through Week 12
- **WHEN** the user opens the program detail screen
- **THEN** twelve week columns appear in order
- **AND** no fertilizer rows appear until the user adds fertilizers

### Requirement: Spreadsheet-style cell editing
Each body cell MUST be editable as a numeric field without opening a blocking full-screen dialog. The user MUST be able to change a value and commit with keyboard confirmation (for example Enter) or by leaving the cell (blur). The grid MUST support moving between adjacent cells with keyboard navigation (for example Tab and arrow keys) when focus is inside the grid.

#### Scenario: Edit cell in place
- **WHEN** the user types a new amount in a week column for a fertilizer row and commits
- **THEN** the value persists through application use cases
- **AND** the spreadsheet remains visible throughout

### Requirement: Cell shows planning amount only
Each cell MUST display and edit a single numeric planning amount. The cell MUST NOT expose `quantityUnit`, `referenceVolume`, internal IDs, or `sortOrder`. The amount’s unit MUST be implied by the fertilizer row (grams for solid products, milliliters for liquid products) and MAY be shown as a column header hint or row suffix (for example `g` or `mL`).

#### Scenario: Solid fertilizer row uses grams
- **GIVEN** fertilizer F is classified as solid for planning
- **WHEN** the user views row F
- **THEN** week cells accept and display amounts in grams
- **AND** the user is not asked to choose G or mL per cell

#### Scenario: Liquid fertilizer row uses milliliters
- **GIVEN** fertilizer L is classified as liquid for planning
- **WHEN** the user views row L
- **THEN** week cells accept and display amounts in milliliters

### Requirement: Program-level reference volume control
The screen MUST provide exactly one **Reference volume (L)** control for the entire program. Changing it MUST apply to interpreting all cell amounts on that program (amount per that volume). Cell editors MUST NOT include reference volume fields.

#### Scenario: Reference volume not in cell editor
- **WHEN** the user edits any week cell
- **THEN** only the numeric amount is editable in the cell
- **AND** reference volume is read from the program-level control

#### Scenario: Update program reference volume
- **WHEN** the user changes reference volume from 100 L to 200 L and saves
- **THEN** the program stores the new value
- **AND** the spreadsheet continues to show the same per-cell amounts with the updated program reference volume

### Requirement: Add fertilizer to program plan
The user MUST be able to add a fertilizer to the program plan from the detail screen. Adding a fertilizer MUST insert a new row and MUST initialize every week cell to **0** for that fertilizer.

#### Scenario: Add fertilizer initializes zeros
- **WHEN** the user adds fertilizer F to a program with 12 weeks
- **THEN** a new row for F appears
- **AND** each of the 12 week cells shows 0 until the user changes them

### Requirement: Remove fertilizer from program plan
The user MUST be able to remove a fertilizer row from the program plan. Removal MUST require explicit confirmation when it would delete persisted dosages. After removal, the fertilizer MUST no longer appear as a row.

#### Scenario: Confirm remove fertilizer row
- **WHEN** the user removes fertilizer F from the program
- **THEN** the system asks for confirmation
- **AND** after confirm, row F and its week dosages are removed from the program plan

### Requirement: Insert and remove weeks
The user MUST be able to add a week column and remove an existing week column from the program. New weeks MUST receive an automatic `sortOrder` without exposing `sortOrder` in the UI. Removing a week MUST require confirmation and MUST remove that week’s recipe and dosages.

#### Scenario: Add week column
- **WHEN** the user adds a week with label `Week 13`
- **THEN** a new column appears at the end of the week sequence
- **AND** every existing fertilizer row shows 0 in the new column until edited

#### Scenario: Remove week column
- **WHEN** the user removes a week column and confirms
- **THEN** that column no longer appears
- **AND** dosages tied to that week are deleted

### Requirement: One cell value per fertilizer and week
The spreadsheet MUST maintain at most one planning amount per fertilizer per week. The UI MUST NOT support multiple stacked dosages of the same fertilizer in the same week column.

#### Scenario: Single value in cell
- **GIVEN** fertilizer F and Week 3
- **WHEN** the user views the cell at (F, Week 3)
- **THEN** at most one numeric value is shown and edited

### Requirement: Program header navigation and feedback
The screen MUST show program name and optional description, the program-level reference volume control, and navigation back to the programs list. Loading, validation errors, and save failures MUST use English messages near the affected control or as a page alert without discarding in-progress cell edits unnecessarily.

#### Scenario: Validation on zero reference volume
- **WHEN** the user sets reference volume to an invalid value
- **THEN** an English error explains the problem
- **AND** previously entered cell values remain unchanged

### Requirement: Narrow viewport spreadsheet usability
When the grid is wider than the viewport, the user MUST scroll horizontally while keeping fertilizer row labels and/or week headers identifiable (sticky first column or header). The implementation MUST use MUI Core components only.

#### Scenario: Scroll wide program
- **WHEN** the program has many week columns on a narrow screen
- **THEN** the user can scroll to reach all columns
- **AND** row labels remain associated with their cells

### Requirement: Empty spreadsheet with default weeks
When the program has weeks but no fertilizers in the plan, the spreadsheet MUST show week columns and prompt the user to add fertilizers. New programs created with the default twelve-week rule MUST NOT show a “add first week” empty state.

#### Scenario: New program shows weeks without fertilizers
- **WHEN** the user opens a program created with twelve default weeks and no fertilizers
- **THEN** week columns are visible
- **AND** the user is prompted to add fertilizers to start filling the sheet