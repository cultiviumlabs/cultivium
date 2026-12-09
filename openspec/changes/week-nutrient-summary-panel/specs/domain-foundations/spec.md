# Spec Delta: domain-foundations

## ADDED Requirements

### Requirement: Persisted nutrient deliveries on recipe

Each recipe MUST persist `nutrientDeliveries` as an array of objects with `nutrientId` (UUID v4) and `amountMg` (finite number greater than or equal to zero). The array MUST reflect the domain delivery engine output for that recipe at the last successful recompute. Recipes with no computable nutrients MAY persist an empty array.

#### Scenario: Persist after dosage revision
- **WHEN** the user commits a new dosage quantity for a week
- **THEN** the recipe for that week is updated with recomputed `nutrientDeliveries`
- **AND** stored values match domain recomputation from active snapshots

#### Scenario: Reference volume change refreshes all recipes
- **WHEN** the program reference volume is saved successfully
- **THEN** every recipe in that program has `nutrientDeliveries` recomputed and persisted

### Requirement: Recompute triggers for recipe deliveries

The application MUST recompute and persist `nutrientDeliveries` after: dosage application revision; adding or removing a fertilizer from the program plan; adding or removing a week; replacing the fertilizer on a dosage; and updating program reference volume.

#### Scenario: Add fertilizer row
- **WHEN** a fertilizer is added to the program plan with zero quantities in all weeks
- **THEN** each recipe `nutrientDeliveries` is updated to reflect zero or omitted totals for that fertilizer contribution

## REMOVED Requirements

### Requirement: Limites do motor fora deste change
**Reason:** Recipe-level nutrient aggregation and persistence are in scope via `recipe-nutrient-delivery` and the week summary panel. Comparison to targets, optimization, and automatic formulation recommendations remain out of scope.
**Migration:** No data migration. Remove the prohibition on presenting recipe totals; implement the delivery engine and persisted `nutrientDeliveries` instead.