# Spec Delta: local-data-and-backup

## ADDED Requirements

### Requirement: Recipe nutrient deliveries in backup

Each object in the `recipes` backup collection MUST include `nutrientDeliveries` as an array. Each array item MUST contain `nutrientId` (UUID v4 referencing `nutrients`) and `amountMg` (finite number greater than or equal to zero). Import validation MUST reject items with missing `nutrientDeliveries`, invalid nutrient references, or invalid `amountMg`.

#### Scenario: Export includes deliveries
- **WHEN** the user exports a backup containing programs with planned fertilizers
- **THEN** each recipe entry includes `nutrientDeliveries` with totals consistent with the domain engine at export time

#### Scenario: Import validates deliveries
- **WHEN** an import file omits `nutrientDeliveries` on a recipe
- **THEN** validation fails with an English error
- **AND** no partial recipe data is applied for that invalid record

#### Scenario: Legacy recipe without deliveries on import
- **GIVEN** a backup produced before this field existed is not in scope for this scenario
- **WHEN** a valid current backup is imported
- **THEN** each recipe has a `nutrientDeliveries` array that passes validation