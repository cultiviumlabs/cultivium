# Spec Delta: nutrition-program-editor

## MODIFIED Requirements

### Requirement: Program header navigation and feedback

The screen MUST show program name and optional description, the program-level reference volume control, and navigation back to the programs list. Loading, validation errors, and save failures MUST use English messages near the affected control or as a page alert without discarding in-progress cell edits unnecessarily. The screen MUST provide an explicit **Edit program** action (not an ambiguous click on the read-only title) that opens a dialog to edit program name and description. The dialog MUST prepopulate current persisted values, apply the same name and description validation rules as program creation, offer Save and Cancel, prevent duplicate Save while a request is in progress, update displayed metadata on success without a full page reload, and preserve the user's draft on save failure with clear feedback.

#### Scenario: Validation on zero reference volume

- **WHEN** the user sets reference volume to an invalid value
- **THEN** an English error explains the problem
- **AND** previously entered cell values remain unchanged

#### Scenario: Edit program name and description

- **GIVEN** a program with name `Lettuce 2026` and description `Greenhouse batch`
- **WHEN** the user chooses Edit program, changes the name to `Lettuce spring`, clears the description, and saves
- **THEN** the header shows the new name and no description
- **AND** the values persist after reload
- **AND** week columns, fertilizers, dosages, and reference volume are unchanged

#### Scenario: Reject empty program name in edit dialog

- **WHEN** the user clears the program name and attempts to save
- **THEN** an English validation message explains that the name is required
- **AND** Save does not submit until the name is valid

#### Scenario: Cancel metadata edit

- **WHEN** the user opens Edit program, changes fields, and chooses Cancel
- **THEN** the dialog closes
- **AND** the header still shows the previously persisted name and description