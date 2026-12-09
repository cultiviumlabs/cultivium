# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Week nutrient summary beside spreadsheet

The program detail screen MUST show a **Week nutrients** summary card adjacent to the fertilizer-by-week spreadsheet on large viewports. On narrow viewports the card MUST stack below or above the grid without hiding the grid. The card MUST list nutrient **symbols** for the selected week, aggregated across all fertilizers in the program plan. For each nutrient with a computable delivery, the card MUST show **concentration** as milligrams of element per liter of solution (mg/L) and **total batch mass** as milligrams of element in the full program reference batch (mg). The total column label or supporting text MUST include the reference volume in liters when totals are shown. Nutrient symbol order and week selection behavior (default first week, hover/focus header preview, draft-driven recalculation) MUST remain unchanged.

#### Scenario: Panel beside grid on desktop

- **WHEN** the user opens a program on a wide viewport
- **THEN** the week nutrient summary appears beside the spreadsheet
- **AND** the user can scroll the spreadsheet horizontally while the summary remains visible

#### Scenario: Concentration and total batch mass

- **GIVEN** a valid program reference volume of 10 L and a nutrient with concentration 120 mg/L for the selected week
- **WHEN** the summary lists that nutrient
- **THEN** the UI shows 120 mg/L as concentration
- **AND** shows 1,200 mg as total mass in the 10 L reference batch

#### Scenario: Invalid reference volume hides batch total

- **WHEN** the reference volume draft is empty, zero, negative, or non-numeric
- **THEN** the summary continues to show mg/L concentrations when computable
- **AND** does not show numeric batch totals or zero placeholders
- **AND** concise English copy explains that batch totals need a valid reference volume

### Requirement: Unavailable nutrients in summary

When the delivery engine cannot compute a nutrient total, the summary MUST communicate unavailability in English without showing a misleading numeric concentration or batch total.

#### Scenario: Missing density for liquid contribution

- **WHEN** a week includes a liquid dosage whose snapshot lacks density required for conversion
- **THEN** the summary does not show fabricated mg/L or mg values for nutrients blocked by that dosage