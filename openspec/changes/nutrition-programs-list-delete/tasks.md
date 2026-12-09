# Tasks: nutrition-programs-list-delete

## 1. Application

- [x] 1.1 Add `deleteNutritionProgramUseCase` (reuse `removeProgramWeekUseCase` per week, then `programRepository.remove`) and unit test — verify `npm test` for the new test file.

## 2. Composition

- [x] 2.1 Expose `delete(programId)` on `NutritionProgramAppApi` — verify TypeScript build.

## 3. Presentation

- [x] 3.1 Add actions column, delete icon, `ConfirmActionDialog`, and wire `nutritionPrograms.delete` on `NutritionProgramsPage`.
- [x] 3.2 Extend `emptyNutritionProgramsApi` with `delete`; add page tests for confirm/cancel paths — verify `npm test` for `NutritionProgramsPage`.

## 4. Close-out

- [ ] 4.1 Archive change and sync specs after review when the project OpenSpec workflow requires it.