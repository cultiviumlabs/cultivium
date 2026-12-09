# Design: UX-10 — Edit program metadata

## Domain

Reuse `updateNutritionProgram` with a patch limited to `name` and `description`. Identity, reference volume, weeks, and dosages are untouched.

## Application

`updateProgramMetadataUseCase(programId, { name, description })` loads the program, applies the domain patch, calls `programRepository.replace` when values change, and maps `DomainError` to `ApplicationError`. No dosage or recipe recomputation.

## Presentation

- `EditProgramMetadataDialog` holds draft fields, field-level name validation, and save-in-progress guard.
- `program-metadata-form-model.ts` centralizes submittability checks and description normalization (same rules as the create dialog).
- `NutritionProgramDetailPage` adds an **Edit program** button beside the title area; successful save updates local detail state via silent reload.

## Persistence

Existing `NutritionProgramRepository.replace` and IndexedDB `put` on the nutrition program store.