# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Week column header presentation

Week labels in column headers MUST use typography smaller than body cell text so many columns fit on screen. Header cells MUST show a visible hover and keyboard focus affordance so users can discover they are clickable. Header controls MUST remain usable when horizontal scroll is active (sticky header behavior unchanged). Each week column MUST enforce a minimum width sufficient to read typical dosage values and edit cells with pointer or touch. When the sum of column widths exceeds the available viewport, the spreadsheet container MUST allow horizontal scrolling rather than shrinking week columns below that minimum. The sticky fertilizer name column MUST remain visible during horizontal scroll.

#### Scenario: Week header typography

- **WHEN** the user views a program with twelve or more week columns
- **THEN** week column header text is visually smaller than fertilizer row body text
- **AND** headers remain readable at default zoom

#### Scenario: Narrow viewport horizontal scroll

- **WHEN** the user views the program on a viewport narrower than the full grid width
- **THEN** week columns keep at least the configured minimum width
- **AND** the user can scroll horizontally to reach later weeks
- **AND** the fertilizer column stays sticky at the left edge

### Requirement: Add fertilizer to program plan

The user MUST be able to add a fertilizer to the program plan from the detail screen. Adding a fertilizer MUST insert a new row and MUST initialize every week cell to **0** for that fertilizer. The add-fertilizer dialog MUST use a searchable MUI selection control (not a native HTML select). The control MUST allow filtering by fertilizer name, show loading and error states when the catalog is not ready, show an English empty state when no option matches the search, exclude archived fertilizers and fertilizers already in the program from choosable options, support keyboard navigation, and prevent confirmation without a valid selection. Domain add-fertilizer behavior and duplicate rules MUST remain unchanged.

#### Scenario: Add fertilizer initializes zeros

- **WHEN** the user adds fertilizer F to a program with 12 weeks
- **THEN** a new row for F appears
- **AND** each of the 12 week cells shows 0 until the user changes them

#### Scenario: Search and pick fertilizer

- **WHEN** the user opens Add fertilizer and types part of a fertilizer name
- **THEN** matching fertilizers appear in the list
- **AND** the user can select one and confirm to add it

## ADDED Requirements

### Requirement: Suggested label when adding a week

When the user opens the Add week dialog, the week label field MUST be pre-filled with a suggested label derived from existing week labels without renaming any existing week. When one or more existing labels match the `Week N` pattern, the suggestion MUST be `Week {M+1}` where M is the greatest N among those labels (gaps do not reduce M). When no `Week N` label exists, the suggestion MUST use the same default naming as `defaultWeekLabel` for the next `sortOrder`. The user MUST be able to edit the suggestion before saving. Existing validation for empty labels and duplicate labels on edit MUST remain in effect.

#### Scenario: Sequential weeks suggest next number

- **GIVEN** weeks labeled Week 1 through Week 12
- **WHEN** the user opens Add week
- **THEN** the label field shows Week 13

#### Scenario: Gaps in week numbers

- **GIVEN** weeks labeled Week 1 and Week 5
- **WHEN** the user opens Add week
- **THEN** the label field shows Week 6

#### Scenario: User edits suggestion

- **WHEN** the user opens Add week, changes the suggested label, and saves
- **THEN** the program stores the edited label