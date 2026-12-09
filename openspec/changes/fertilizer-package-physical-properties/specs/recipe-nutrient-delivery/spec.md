# Spec Delta: recipe-nutrient-delivery

## Purpose

Defines how the product computes total element mass delivered by a nutrition program recipe from planned fertilizer amounts, using snapshot package physics and derived liquid density.

## ADDED Requirements

### Requirement: Delivery totals use program reference volume
The engine MUST interpret each dosage amount as planned for the program `referenceVolume` in liters. For each nutrient, the engine MUST output **total milligrams of element** delivered in that reference batch, not a per-liter display unit.

#### Scenario: Total mg scales with reference volume
- **GIVEN** a recipe whose dosages and snapshots yield 50 mg/L of N for the applied rates
- **WHEN** the program reference volume is 100 L
- **THEN** the aggregated N total for the recipe is 5 000 mg

### Requirement: Historical data from active snapshots only
Delivery calculation MUST use each dosage `activeSnapshotId` composition entries and snapshot package fields (`physicalState`, `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams`). It MUST NOT read live fertilizer catalog data for persisted totals.

#### Scenario: Fertilizer cadastro change after dosage
- **GIVEN** a dosage whose snapshot captured package physics and composition at creation
- **WHEN** the fertilizer registration is later edited
- **THEN** recomputation from that dosage still uses snapshot data
- **AND** persisted recipe deliveries match snapshot-based recomputation

### Requirement: Per-dosage unavailable without substitute values
When a dosage contribution cannot be converted, the engine MUST NOT invent mass or nutrient amounts. Nutrients blocked for a dosage MUST be marked unavailable without persisting false `amountMg`.

#### Scenario: Liquid dosage without complete snapshot physics
- **WHEN** a liquid dosage uses mass-based composition requiring product mass
- **AND** the active snapshot lacks valid package fields for derived density
- **THEN** that dosage does not contribute numeric nutrient mass
- **AND** no silent zero is assumed

#### Scenario: Direct g/L without double density conversion
- **GIVEN** composition entry with normalized base `G_PER_L` on a liquid
- **WHEN** dosage quantity is in `ML`
- **THEN** conversion uses snapshot-derived density once to obtain product mass
- **AND** does not apply density again to the g/L concentration value

### Requirement: Aggregate all dosages in one recipe
For a single recipe, the engine MUST sum computable milligrams per `nutrientId` across all dosages.

#### Scenario: Two fertilizers same week
- **GIVEN** recipe R with dosages for fertilizers A and B in the same week
- **WHEN** delivery is computed for R
- **THEN** each nutrient total equals the sum of per-dosage mg for A and B

### Requirement: Single domain delivery engine
The computation MUST live in the domain layer without UI imports. Application and presentation previews MUST call the same functions.

#### Scenario: Application and UI share engine
- **WHEN** the application persists recipe deliveries after a dosage revision
- **THEN** it uses the same domain aggregation as the program editor draft preview