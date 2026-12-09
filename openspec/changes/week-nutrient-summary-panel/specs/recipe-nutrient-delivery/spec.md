# Spec Delta: recipe-nutrient-delivery

## Purpose

Defines how the product computes total element mass delivered by a nutrition program recipe from planned fertilizer amounts, independent of any single screen.

## ADDED Requirements

### Requirement: Delivery totals use program reference volume

The engine MUST interpret each dosage amount as planned for the program `referenceVolume` in liters. For each nutrient, the engine MUST output **total milligrams of element** delivered in that reference batch, not a per-liter display unit.

#### Scenario: Total mg scales with reference volume
- **GIVEN** a recipe whose dosages and snapshots yield 50 mg/L of N for the applied rates
- **WHEN** the program reference volume is 100 L
- **THEN** the aggregated N total for the recipe is 5 000 mg

### Requirement: Historical composition from active snapshots

Delivery calculation MUST use each dosage `activeSnapshotId` composition entries (`normalizedValue`, `normalizedBase`, chemical form already reflected in normalization) and snapshot density when required. It MUST NOT read live `fertilizerCompositions` for totals shown or persisted for that recipe.

#### Scenario: Fertilizer cadastro change after dosage
- **GIVEN** a dosage whose snapshot captured 10 % P as element at creation
- **WHEN** the fertilizer declaration is later edited in the catalog
- **THEN** recomputation from that dosage still uses snapshot entries
- **AND** persisted recipe deliveries match snapshot-based recomputation

### Requirement: Per-dosage unavailable without substitute values

When a dosage contribution cannot be converted (for example liquid quantity without snapshot density for a mass-fraction composition), the engine MUST NOT invent mass or nutrient amounts for that dosage. Aggregated totals MUST include only nutrients whose contributions are fully computable, or the product MUST mark those nutrients unavailable in presentation without persisting a false `amountMg`.

#### Scenario: Liquid dosage without density
- **WHEN** a liquid dosage uses composition on a mass basis requiring product mass
- **AND** the active snapshot has no valid density pair
- **THEN** that dosage does not contribute numeric nutrient mass
- **AND** no silent zero is assumed for missing conversion

### Requirement: Aggregate all dosages in one recipe

For a single recipe, the engine MUST sum computable milligrams per `nutrientId` across all dosages. At most one dosage per fertilizer per recipe MUST be assumed (program planning model).

#### Scenario: Two fertilizers same week
- **GIVEN** recipe R with dosages for fertilizers A and B in the same week
- **WHEN** delivery is computed for R
- **THEN** each nutrient total equals the sum of per-dosage mg for A and B

### Requirement: Reusable domain entry point

The computation MUST live in the domain layer without UI or persistence imports so application services and presentation previews can call the same functions.

#### Scenario: Application and UI share engine
- **WHEN** the application persists recipe deliveries after a dosage revision
- **THEN** it uses the same domain aggregation as the program editor draft preview