# Spec Delta: domain-foundations

## ADDED Requirements

### Requirement: Delete nutrition program

The system MUST allow deleting an entire nutrition program, which removes the program record and all weeks belonging to that program, each week's recipe, and all dosages in those recipes. The presentation layer MUST require explicit user confirmation before invoking delete. If the program id does not exist, the operation MUST be refused with a clear not-found outcome.

#### Scenario: Delete program removes weeks and dosages
- **GIVEN** program P has Week 1 with dosages and Week 2 with dosages
- **WHEN** the user deletes program P and confirms
- **THEN** program P no longer exists
- **AND** neither week, recipe, nor dosage from P remains

#### Scenario: Delete unknown program
- **GIVEN** no program exists with id X
- **WHEN** delete is requested for id X
- **THEN** the operation is refused as not found