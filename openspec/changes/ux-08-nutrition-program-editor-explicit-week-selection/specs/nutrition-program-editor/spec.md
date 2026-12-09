# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Edit week label from column header

Each week column header MUST provide a dedicated **manage** control (distinct from week selection) that opens a compact dialog showing the current week label in an editable field. The user MUST be able to save a non-empty trimmed label or cancel without changes. Saving MUST persist the label through application use cases. Validation errors MUST appear in English in the dialog without discarding other in-progress spreadsheet edits.

#### Scenario: Rename week from header

- **WHEN** the user opens week management for Week 3, changes the label to `Transplant`, and saves
- **THEN** the column header displays `Transplant`
- **AND** the updated label persists after reload

#### Scenario: Reject empty week label

- **WHEN** the user clears the week label and attempts to save
- **THEN** an English validation message explains that the label is required
- **AND** the previous label remains until a valid save

### Requirement: Spreadsheet layout fertilizer rows by week columns

The program detail screen MUST render one spreadsheet-style grid. Column headers MUST be week labels ordered by ascending `sortOrder`. Row headers MUST be fertilizer names for every fertilizer included in the program plan. Each body cell MUST be the intersection of one fertilizer row and one week column. Week column header cells MUST expose an explicit control to **select** that week for nutrient summary and column highlight, and a separate control to open week **management** (label edit and delete). Fertilizer name text in the sticky first column MUST NOT open removal; removal MUST use a dedicated control in the row header.

#### Scenario: Open program with default weeks

- **GIVEN** a newly created program with weeks labeled Week 1 through Week 12
- **WHEN** the user opens the program detail screen
- **THEN** twelve week columns appear in order
- **AND** no fertilizer rows appear until the user adds fertilizers

## ADDED Requirements

### Requirement: Explicit selected week for nutrient summary

The program detail screen MUST keep a single **selected week** id shared by the spreadsheet and the week nutrient summary card. Activating a week column header select control (pointer click, tap, or keyboard confirmation while focused) MUST set the selected week. The selected week MUST remain selected after the pointer leaves the header or column. The summary card MUST show nutrient totals for the selected week only. The selected week column MUST have a visible selected state exposed to assistive technology (for example `aria-pressed` on the select control). Pointer hover over a column header MAY show a temporary preview highlight on that column but MUST NOT change the selected week or summary totals.

#### Scenario: Select week on header activation

- **WHEN** the user activates the select control on the Week 5 column header
- **THEN** Week 5 becomes the selected week
- **AND** the summary title and totals reflect Week 5
- **AND** the Week 5 column shows a selected indication

#### Scenario: Hover does not change summary week

- **GIVEN** Week 1 is selected
- **WHEN** the user moves the pointer over the Week 5 column header without activating select
- **THEN** the summary continues to show Week 1
- **AND** Week 5 MAY show a hover preview indication

#### Scenario: Initial selected week

- **GIVEN** a program with weeks ordered by `sortOrder`
- **WHEN** the user opens the program detail screen
- **THEN** the week with the lowest `sortOrder` is selected

#### Scenario: Remove selected week

- **GIVEN** Week 3 is selected among several weeks
- **WHEN** the user deletes Week 3 and confirms
- **THEN** a remaining week becomes selected (preferring the nearest column position when possible)
- **AND** the summary does not reference the deleted week

#### Scenario: Remove final week

- **WHEN** the user removes the last remaining week and confirms
- **THEN** no week is selected
- **AND** the summary empty state or absence is handled safely

#### Scenario: Add week preserves selection

- **GIVEN** Week 2 is selected
- **WHEN** the user adds a new week at the end of the program
- **THEN** Week 2 remains selected unless product rules explicitly select the new week