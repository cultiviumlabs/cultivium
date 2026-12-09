# Spec Delta: nutrition-program-editor

## ADDED Requirements

### Requirement: Week nutrient summary beside spreadsheet

The program detail screen MUST show a **Week nutrients** summary card adjacent to the fertilizer-by-week spreadsheet on large viewports. On narrow viewports the card MUST stack below or above the grid without hiding the grid. The card MUST list nutrient **symbols** and **total milligrams** for the selected week, aggregated across all fertilizers in the program plan for the program reference volume.

#### Scenario: Panel beside grid on desktop
- **WHEN** the user opens a program on a wide viewport
- **THEN** the week nutrient summary appears beside the spreadsheet
- **AND** the user can scroll the spreadsheet horizontally while the summary remains visible

#### Scenario: Nutrient symbols and mg only
- **WHEN** the summary lists a nutrient
- **THEN** the UI shows its chemical symbol (for example N, P, K)
- **AND** shows a total mass in milligrams for the reference volume batch

### Requirement: Default summary week is first in program order

When the detail screen loads, the summary MUST select the week with the lowest `sortOrder` in the program.

#### Scenario: Initial week on open
- **GIVEN** a program with weeks Week 1 through Week 12
- **WHEN** the user opens the program detail screen
- **THEN** the summary shows totals for Week 1

### Requirement: Hover week column header updates summary week

Hovering the pointer over a week column header MUST change the summary to that week without requiring a click. Keyboard focus on the week header control MUST also select that week for the summary.

#### Scenario: Hover changes preview week
- **WHEN** the user moves the pointer over the Week 5 column header
- **THEN** the summary title and totals reflect Week 5

### Requirement: Summary updates from cell drafts before commit

While the user edits a numeric cell amount without committing, the summary for the affected week MUST recalculate using the in-progress draft value for that cell together with committed values for other cells.

#### Scenario: Draft quantity updates totals
- **WHEN** the user changes a week cell amount for fertilizer F and the draft reads 200 before blur or Enter
- **THEN** the summary for that week shows nutrient totals consistent with quantity 200 for F
- **AND** persisted `nutrientDeliveries` remain unchanged until commit succeeds

### Requirement: Unavailable nutrients in summary

When the delivery engine cannot compute a nutrient total, the summary MUST communicate unavailability in English without showing a misleading numeric total.

#### Scenario: Missing density for liquid contribution
- **WHEN** a week includes a liquid dosage whose snapshot lacks density required for conversion
- **THEN** the summary does not show a fabricated mg value for nutrients blocked by that dosage