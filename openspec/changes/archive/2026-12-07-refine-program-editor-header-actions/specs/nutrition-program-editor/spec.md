# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Spreadsheet layout fertilizer rows by week columns
The program detail screen MUST render one spreadsheet-style grid. Column headers MUST be week labels ordered by ascending `sortOrder`. Row headers MUST be fertilizer names for every fertilizer included in the program plan. Each body cell MUST be the intersection of one fertilizer row and one week column. Week column header cells MUST be interactive controls (not plain static text) that open week management. Fertilizer name text in the sticky first column MUST be interactive controls that open fertilizer removal confirmation.

#### Scenario: Open program with default weeks
- **GIVEN** a newly created program with weeks labeled Week 1 through Week 12
- **WHEN** the user opens the program detail screen
- **THEN** twelve week columns appear in order
- **AND** no fertilizer rows appear until the user adds fertilizers

#### Scenario: No separate remove action rows above grid
- **WHEN** the user views the program detail screen with weeks and fertilizers in the plan
- **THEN** the UI MUST NOT show a row of per-week remove buttons above the spreadsheet
- **AND** the UI MUST NOT show a row of per-fertilizer remove buttons above the spreadsheet

### Requirement: Remove fertilizer from program plan
The user MUST be able to remove a fertilizer row from the program plan by activating the fertilizer name in the spreadsheet row header. Removal MUST open a confirmation dialog. Removal MUST require explicit confirmation when it would delete persisted dosages. After removal, the fertilizer MUST no longer appear as a row.

#### Scenario: Confirm remove fertilizer row
- **WHEN** the user activates the fertilizer name in the row header and confirms removal
- **THEN** row F and its week dosages are removed from the program plan
- **AND** the confirmation dialog explains that week dosages for that fertilizer will be deleted

### Requirement: Insert and remove weeks
The user MUST be able to add a week column from the detail screen (existing **Add week** flow). The user MUST remove an existing week column only from the week column header management dialog, not from separate buttons outside the grid. Removing a week MUST require confirmation and MUST remove that week’s recipe and dosages.

#### Scenario: Add week column
- **WHEN** the user adds a week with label `Week 13`
- **THEN** a new column appears at the end of the week sequence
- **AND** every existing fertilizer row shows 0 in the new column until edited

#### Scenario: Remove week column
- **WHEN** the user opens week management from a column header, chooses delete, and confirms
- **THEN** that column no longer appears
- **AND** dosages tied to that week are deleted

## ADDED Requirements

### Requirement: Edit week label from column header
Activating a week column header MUST open a compact dialog showing the current week label in an editable field. The user MUST be able to save a non-empty trimmed label or cancel without changes. Saving MUST persist the label through application use cases. Validation errors MUST appear in English in the dialog without discarding other in-progress spreadsheet edits.

#### Scenario: Rename week from header
- **WHEN** the user opens week management for Week 3, changes the label to `Transplant`, and saves
- **THEN** the column header displays `Transplant`
- **AND** the updated label persists after reload

#### Scenario: Reject empty week label
- **WHEN** the user clears the week label and attempts to save
- **THEN** an English validation message explains that the label is required
- **AND** the previous label remains until a valid save

### Requirement: Week column header presentation
Week labels in column headers MUST use typography smaller than body cell text so many columns fit on screen. Header cells MUST show a visible hover and keyboard focus affordance so users can discover they are clickable. Header controls MUST remain usable when horizontal scroll is active (sticky header behavior unchanged).

#### Scenario: Week header typography
- **WHEN** the user views a program with twelve or more week columns
- **THEN** week column header text is visually smaller than fertilizer row body text
- **AND** headers remain readable at default zoom