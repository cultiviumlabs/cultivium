# Spec Delta: nutrition-program-editor

## ADDED Requirements

### Requirement: Spreadsheet fertilizer rows respect program display order

Fertilizer rows in the program detail spreadsheet MUST follow the program’s saved `fertilizerDisplayOrderIds` when that list is non-empty. Only fertilizers in the program plan MUST appear as body rows. Saved ids not in the plan MUST be ignored. Plan fertilizers missing from the saved order MUST appear after ordered rows, sorted by fertilizer name among themselves. When no saved order exists, rows MUST sort by fertilizer name ascending. The **Cost** row MUST remain below all fertilizer rows and MUST NOT be reorderable.

#### Scenario: Custom fertilizer order after reload

- **GIVEN** a program with `fertilizerDisplayOrderIds` listing fertilizer B before fertilizer A
- **AND** both fertilizers are in the program plan
- **WHEN** the user opens the program detail screen
- **THEN** row B appears above row A in the spreadsheet

#### Scenario: Default name order

- **GIVEN** a program without saved fertilizer display order
- **WHEN** the user views the spreadsheet with fertilizers Alpha and Beta in the plan
- **THEN** Alpha appears above Beta

### Requirement: Reorder spreadsheet fertilizer rows by drag and drop

The user MUST reorder fertilizer spreadsheet rows by dragging a row and dropping it in a new position. Reordering MUST persist through an application use case without a separate page save. Save failures MUST show an English message.

#### Scenario: Drag row persists order

- **WHEN** the user drags fertilizer row F2 above F1 and drops
- **THEN** F2 appears above F1
- **AND** after reload F2 still appears above F1

### Requirement: Keyboard-accessible fertilizer row reorder

Each fertilizer row MUST provide move up and move down controls reachable by keyboard that persist order through the same use case as drag-and-drop.

#### Scenario: Move row up

- **WHEN** the user activates move up on the second fertilizer row
- **THEN** that row moves one position earlier
- **AND** the order persists after reload