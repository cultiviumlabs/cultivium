# Spec Delta: application-architecture

## ADDED Requirements

### Requirement: Delete fertilizer from fertilizers list with cascade warning

The fertilizers list screen MUST support permanent delete with a confirmation dialog. The dialog MUST name the fertilizer, warn that composition, prices, program dosages, and snapshots will be removed, and state the action cannot be undone. English copy only; no duplicate confirm while delete is in progress.

#### Scenario: Confirm delete with references
- **GIVEN** fertilizer "Calcium nitrate" is used in at least one nutrition program
- **WHEN** the user activates delete for that row and confirms in the dialog
- **THEN** the fertilizer delete API completes successfully
- **AND** "Calcium nitrate" no longer appears in the list

#### Scenario: Cancel delete from list
- **GIVEN** the delete confirmation dialog is open for a fertilizer
- **WHEN** the user chooses Cancel
- **THEN** no delete API call is made
- **AND** the fertilizer remains in the list

#### Scenario: No in-use refusal for referenced fertilizer
- **GIVEN** fertilizer F is referenced by a nutrition program dosage
- **WHEN** the user confirms delete on the fertilizers list
- **THEN** the UI does not show the message that the fertilizer cannot be deleted because it is used in a nutrition program or nutrition table
- **AND** delete proceeds via the cascade delete operation