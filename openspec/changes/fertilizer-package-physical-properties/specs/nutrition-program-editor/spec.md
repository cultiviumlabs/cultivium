# Spec Delta: nutrition-program-editor

## ADDED Requirements

### Requirement: Week nutrient summary uses package physics
When the program detail screen shows week nutrient totals (summary card or equivalent), totals MUST use snapshot package physics and derived liquid density through the domain delivery engine.

#### Scenario: Missing package physics for liquid contribution
- **WHEN** a week includes a liquid dosage whose snapshot lacks complete package fields
- **THEN** the panel marks affected nutrients unavailable
- **AND** does not invent totals from legacy density

#### Scenario: Draft edits refresh summary
- **WHEN** the user changes a week cell amount before commit where draft preview is supported
- **THEN** week nutrient totals recomputed from draft quantities use the same domain engine as persistence

### Requirement: Live nutrient calculation during spreadsheet editing
While the user edits dosage amounts in the program spreadsheet (committed values or in-cell drafts where preview is supported), the system MUST recompute nutrient amounts in milligrams through the domain delivery engine used for persisted `nutrientDeliveries`. Missing package physics MUST surface as unavailable, not zero.

#### Scenario: Real-time preview on draft quantity
- **WHEN** the user types a new positive finite amount in a cell and preview is active
- **THEN** week nutrient totals update before save

#### Scenario: No duplicate conversion pipeline
- **WHEN** delivery is computed for preview and for persistence after commit
- **THEN** both paths call the same domain functions
- **AND** numeric results match for identical inputs