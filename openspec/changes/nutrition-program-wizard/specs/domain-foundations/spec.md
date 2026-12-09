# Spec Delta: domain-foundations

## ADDED Requirements

### Requirement: Formulation algorithms live in domain

Formulation optimization logic, including NNLS and future algorithms, MUST reside in the domain layer. Algorithm contracts MUST accept reference volume, nutrient targets, and candidate fertilizer contribution coefficients, and MUST return non-negative planning quantities and fitted nutrient masses without importing presentation or persistence APIs.

#### Scenario: Domain unit test without browser
- **WHEN** NNLS is executed in an automated domain test
- **THEN** the test runs without DOM, React, MUI, or IndexedDB

### Requirement: Wizard does not persist draft state

The product MUST NOT store wizard selections, algorithm parameters, or last calculation results in durable stores. Only the explicitly created nutrition program and its dosages are persisted.

#### Scenario: No wizard collection in backup
- **WHEN** the user exports a backup after using the wizard without creating a program
- **THEN** the backup envelope does not contain wizard-specific draft records

### Requirement: Formulation scaling uses program reference volume

When formulation targets are scaled from a reference program to a wizard reference volume, the domain MUST apply the linear factor `wizardVolumeLiters / referenceProgramVolumeLiters` to each reference `amountMg` and MUST compute candidate contributions at `wizardVolumeLiters` using the same delivery rules as the program editor.

#### Scenario: Scaling factor applied in domain tests
- **WHEN** an automated domain test scales 10 mg at 3 L to 9 L
- **THEN** the scaled target is 30 mg before optimization

### Requirement: Identity dose scaling in domain

When the candidate fertilizer id set equals the reference week’s positive-dose fertilizer set, the domain MUST compute wizard doses as reference dosage quantity times `wizardVolumeLiters / referenceProgramVolumeLiters` without invoking NNLS.

#### Scenario: Identity scaling domain test
- **GIVEN** reference dosage 2 mL at 3 L and wizard volume 9 L with matching candidate set
- **WHEN** identity formulation runs
- **THEN** the result dose is 6 mL

## REMOVED Requirements

### Requirement: Limites do motor fora deste change
**Reason:** Recipe nutrient totals and comparison workflows are implemented; formulation optimization is now in scope via the nutrition program wizard capability. Automatic recommendations outside the wizard remain out of scope.
**Migration:** No data migration. Remove the blanket prohibition; implement wizard and domain formulation algorithms as the supported optimization path.