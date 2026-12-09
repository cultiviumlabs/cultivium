# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Delete nutrition program from programs list

The nutrition programs list screen MUST show a trailing actions column when at least one program is listed. Each row MUST provide a delete control with an English tooltip and an accessible label that includes the program name. Activating delete MUST open a confirmation dialog before any data is removed. The dialog MUST name the program, state that weeks, recipes, and dosages will be removed, and that the action cannot be undone. Confirm and Cancel MUST be in English. While deletion is in progress, the dialog MUST prevent duplicate confirmation. On success, the list MUST update without requiring a full page reload. On failure, the user MUST see an English error message without losing the rest of the list.

#### Scenario: Confirm delete from list
- **GIVEN** the programs list shows program "Tomato 2026"
- **WHEN** the user activates delete for that row and confirms in the dialog
- **THEN** the program is removed via the nutrition programs API
- **AND** "Tomato 2026" no longer appears in the list

#### Scenario: Cancel delete from list
- **GIVEN** the delete confirmation dialog is open for a program
- **WHEN** the user chooses Cancel
- **THEN** no delete API call is made
- **AND** the program remains in the list