# Proposal: Redesign nutrition program editor

## Why

Nutrition programs are edited by comparing fertilizer rates across weeks. The current UI hides that comparison behind per-week cards, treats reference volume as a per-dosage field, and does not match how agronomists use spreadsheets. This change defines an Excel-like program editor and aligns the domain so reference volume belongs to the program, not each dosage cell.

## What Changes

- **BREAKING (domain):** `referenceVolume` and `referenceVolumeUnit` move to the **nutrition program** (one value per program). Dosages store only the amount for that week’s cell; snapshots still capture the program reference volume in `applicationCapture` at create/revise time.
- **BREAKING (domain):** New programs are created with **12 weeks** (`Week 1` … `Week 12`) and empty fertilizer rows added by the user.
- **BREAKING (domain):** Dosage `quantity` MAY be **0** for planned cells (fertilizer added to the program but not yet dosed). `quantityUnit` is derived from fertilizer product form (solid → `G`, liquid → `ML`), not chosen per cell.
- **Editor:** Single **spreadsheet** on `/programs/:programId`: rows = fertilizers in the program plan; columns = weeks; cells = numeric amount in the row’s unit.
- **Editor:** Program-level **Reference volume (L)** control; cells do not edit reference volume.
- **Editor:** Users add/remove weeks, add fertilizers (all week cells initialize to `0`), and edit cells with spreadsheet-style interaction (inline values, keyboard-friendly navigation).
- At most **one** dosage per fertilizer per week (one cell value).
- **Out of scope:** Nutrient totals matrix; duplicate program; reorder weeks by drag; MUI X Data Grid; backup JSON version bump (handled when archiving both changes).

## Capabilities

### New Capabilities

- `nutrition-program-editor`: Spreadsheet presentation, week/fertilizer actions, and program-level reference volume on the program detail route.

### Modified Capabilities

- `domain-foundations`: Program fields, program creation default weeks, dosage quantity rules, reference volume ownership, fertilizer product unit for planning, and one-dosage-per-fertilizer-per-recipe for the planning model.

## Impact

- **Domain / application:** `nutritionProgram`, `dosage`, create-program and add-fertilizer-to-program flows; `addWeek` / **remove week** use cases; revise snapshot rules when program reference volume changes.
- **Persistence / backup:** Program records gain `referenceVolume`; migration for existing programs (default reference volume, reconcile dosages).
- **Presentation:** Replace `NutritionProgramDetailPage` with spreadsheet component; adjust `create` on programs list to provision 12 weeks.
- **OpenSpec:** Delta in this change; `define-cultivium-foundations` remains historical until archive/sync reconciles merged specs.