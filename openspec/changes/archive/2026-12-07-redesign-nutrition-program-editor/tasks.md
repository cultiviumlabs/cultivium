# Tasks

## 1. Domain and program lifecycle

- [x] 1.1 Add `referenceVolume` and `referenceVolumeUnit` to `nutritionProgram` entity, validation, and IndexedDB record — verify domain unit tests for positive volume and defaults.
- [x] 1.2 Change create-program flow to provision weeks 1–12 (`Week 1` … `Week 12`) with recipes — verify integration test creates exactly twelve weeks.
- [x] 1.3 Implement `resolveFertilizerPlanningQuantityUnit` (density present ⇒ `ML`, else `G`) — verify tests for solid vs liquid fertilizers.
- [x] 1.4 Allow dosage `quantity` ≥ 0; remove per-dosage reference volume from domain model; use program volume in snapshot builder — verify normalization scenario still passes with program volume.
- [x] 1.5 Enforce at most one dosage per (`recipeId`, `fertilizerId`) — verify duplicate insert rejected.

## 2. Application use cases

- [x] 2.1 Add `addFertilizerToProgram` creating one zero-quantity dosage per week with snapshots — verify twelve dosages after add on default program.
- [x] 2.2 Add `removeFertilizerFromProgram` and `removeProgramWeek` with confirmation left to UI — verify week removal deletes recipe dosages.
- [x] 2.3 Add `updateProgramReferenceVolume` revising snapshots per design — verify `applicationCapture` uses new volume.
- [x] 2.4 Wire APIs in `create-nutrition-program-api` — verify composition tests or app API tests.

## 3. Persistence migration

- [x] 3.1 IndexedDB schema version: program `referenceVolume`; dedupe dosages; backfill program volume from legacy dosage data — verify migration test on fixture DB.
- [x] 3.2 Update backup export/import serializers when touched — verify round-trip test if backup exists in repo. *(N/A: no backup serializers in repo yet; read-time normalization in IDB repositories.)*

## 4. Spreadsheet presentation

- [x] 4.1 Build `program-spreadsheet-model.ts` (rows, week columns, cell quantities, unit suffix) — verify unit tests.
- [x] 4.2 Implement `ProgramSpreadsheet` grid with inline numeric cells, Tab/arrow focus, program-level Reference volume (L) field — verify keyboard navigation manually or via test utils.
- [x] 4.3 Add fertilizer picker, remove row, add/remove week actions with confirm dialogs — verify English copy and zero initialization on new row.
- [x] 4.4 Replace `NutritionProgramDetailPage` body with spreadsheet; update `NutritionProgramsPage` create flow for default weeks — verify page tests pass.

## Workflow follow-up

- Archive `redesign-nutrition-program-editor` after implementation review, syncing `nutrition-program-editor` into `openspec/specs/`.
- Keep `define-cultivium-foundations` domain specs unchanged unless domain behavior gaps are discovered during apply.