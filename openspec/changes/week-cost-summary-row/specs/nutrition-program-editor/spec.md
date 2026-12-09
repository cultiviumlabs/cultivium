# Spec Delta: nutrition-program-editor

## ADDED Requirements

### Requirement: Week cost row in nutrient summary card

The **Week nutrients** summary card MUST include a final table row labeled **Cost** after all nutrient lines. The row MUST reflect the **selected week** only. Column layout MUST match the nutrient table: nutrient label, concentration column, and third column for the monetary total. The concentration cell for **Cost** MUST NOT show a numeric nutrient concentration (for example show an em dash).

#### Scenario: Cost row visible with nutrients

- **WHEN** the summary lists one or more nutrients for the selected week
- **THEN** a **Cost** row appears below the nutrient lines
- **AND** the cost value appears in the third column

#### Scenario: Cost row when reference volume invalid for batch mass

- **WHEN** the reference volume field is empty or not a positive number so nutrient batch totals are hidden
- **THEN** nutrient batch totals MAY show em dash per existing rules
- **AND** the **Cost** row still shows the week estimated cost when pricing data allows

### Requirement: Week cost uses same rules as per-dosage consult

For each fertilizer dosage in the selected week, estimated line cost MUST use the same resolution order as the dosage cost consult panel: snapshot captured unit price when present, otherwise current catalog price for that fertilizer, with the same unavailability rules for missing price or unit conversion failures. Line amount MUST be unit price times planning quantity for the program reference volume semantics already used in the spreadsheet.

#### Scenario: Full week total

- **GIVEN** every fertilizer in the selected week has a resolvable estimated line cost
- **WHEN** the user views the summary card
- **THEN** the **Cost** row shows the sum of those line costs in a single currency
- **AND** no partial-total warning is shown

#### Scenario: Partial week total with warning

- **GIVEN** at least one dosage in the selected week lacks a resolvable estimated cost
- **AND** at least one other dosage has a resolvable cost
- **WHEN** the user views the summary card
- **THEN** the **Cost** row shows the sum of resolvable line costs only
- **AND** an English warning states that the total is partial and how many fertilizers were excluded from the sum

#### Scenario: No resolvable costs in week

- **GIVEN** the selected week has fertilizers in the plan
- **AND** no dosage has a resolvable estimated cost
- **WHEN** the user views the summary card
- **THEN** the **Cost** row communicates unavailability in English without a fabricated total

#### Scenario: Mixed currency blocks sum

- **GIVEN** resolvable line costs in the selected week use more than one currency code
- **WHEN** the user views the summary card
- **THEN** the **Cost** row does not show a numeric combined total
- **AND** an English message explains that costs cannot be summed across currencies

### Requirement: Week cost updates from cell drafts

While the user edits a spreadsheet cell amount without committing, the **Cost** row for the affected week MUST recalculate using the in-progress draft for that cell together with committed or draft rules used elsewhere for preview totals.

#### Scenario: Draft quantity changes week cost

- **WHEN** the user increases a cell amount for fertilizer F in the selected week and the draft is not yet committed
- **THEN** the **Cost** row reflects the cost for the draft quantity for F
- **AND** persisted dosages remain unchanged until commit succeeds