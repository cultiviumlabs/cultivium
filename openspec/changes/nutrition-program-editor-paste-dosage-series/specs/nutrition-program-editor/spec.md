# Spec Delta: nutrition-program-editor

## ADDED Requirements

### Requirement: Paste dosage series across fertilizer row

Pasting into a fertilizer row cell MUST apply whitespace-separated multi-token dosage series to that row only, mapping tokens to weeks from the first column in `sortOrder` order, with the same validation and persistence rules as single-cell entry.

#### Scenario: Paste fills weeks from first column

- **GIVEN** a program with week columns Week 1 through Week 12 in sort order
- **AND** a fertilizer row with every week cell at 0
- **WHEN** the user pastes `2.5 5.2 7.0 8.5 7.6 7.6 6.6 6.6 6.6 4.7 4.7 2.8` into any cell on that row
- **THEN** Week 1 shows 2.5 and Week 12 shows 2.8 for that fertilizer
- **AND** intermediate weeks show the corresponding pasted values in order

#### Scenario: Fewer pasted values than week columns

- **GIVEN** a program with more week columns than pasted amounts
- **WHEN** the user pastes a series with fewer tokens than week columns on a fertilizer row
- **THEN** the first N week columns receive the first N pasted amounts
- **AND** week columns without a corresponding token keep their previous committed amounts unchanged

#### Scenario: More pasted values than week columns

- **GIVEN** a program with twelve week columns
- **WHEN** the user pastes a series with more than twelve valid tokens on a fertilizer row
- **THEN** only the first twelve tokens are applied to week columns
- **AND** extra tokens are discarded

#### Scenario: Single value paste is not a series

- **WHEN** the user pastes clipboard text with a single dosage token into a focused cell
- **THEN** the default single-cell paste behavior applies (the focused cell draft only)
- **AND** other week cells on the row are not updated by that paste

#### Scenario: Reject invalid series without partial save

- **WHEN** the user pastes a multi-token series where any token is non-finite or negative
- **THEN** an English validation message appears on the focused cell
- **AND** no week cell on that row is persisted from that paste attempt

#### Scenario: Series paste shows progress and refreshes once

- **WHEN** a valid series paste persists multiple week cells
- **THEN** the user sees in-progress feedback while saves run
- **AND** the spreadsheet refreshes from persisted data once after all revisions complete