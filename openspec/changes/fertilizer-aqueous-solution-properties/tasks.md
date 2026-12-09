# Tasks

## 1. Domain model and validation

- [ ] 1.1 Extend `Fertilizer`, create/update/rehydrate inputs and `FertilizerErrorCode` with the three optional aqueous-solution fields; enforce integer/range rules and liquid+solubility rejection in `assertValidFertilizerRecord` / create / update — verify via new and updated cases in `fertilizer.test.ts`.
- [ ] 1.2 Extract or reuse shared validators for backup import (same rules as domain) — verify `fertilizer.test.ts` and any shared validator unit tests pass.

## 2. Backup import/export contract

- [ ] 2.1 Add keys to `FERTILIZER_BACKUP_KEYS`, parse/validate types in `validate-backup-envelope.ts`, and extend backup envelope TypeScript types — verify tests in `validate-backup-envelope` (or related) cover legacy import without new keys and reject invalid aqueous values.
- [ ] 2.2 Ensure export includes optional aqueous fields when set — verify round-trip test export → parse accepts values.

## 3. IndexedDB persistence

- [ ] 3.1 Map optional aqueous fields in fertilizer IndexedDB repository (and in-memory repo if mirrored) — verify repository tests or existing persistence tests still pass and read/write the new properties.

## 4. Application use cases

- [ ] 4.1 Thread optional fields through create/update fertilizer with compositions inputs and mappers — verify `create-fertilizer-with-compositions.use-cases.test.ts` and `update-fertilizer-with-compositions.use-cases.test.ts` with at least one case persisting aqueous properties.

## 5. Registration UI

- [ ] 5.1 Extend `FertilizerDetailsFormState`, parsers, mappers to/from domain, and field errors in `new-fertilizer-form-model.ts` — verify `new-fertilizer-form-model.test.ts` for validation and liquid clears solubility.
- [ ] 5.2 Add optional aqueous-solution subsection in `fertilizer-registration-form-fields.tsx` (solubility only for Solid) — verify `NewFertilizerPage.test.tsx` / `EditFertilizerPage.test.tsx` or form-model tests for visibility and labels.
- [ ] 5.3 Update validation focus map if new fields participate in first-error focus — verify `fertilizer-registration-validation-focus.test.ts` if targets change.

## 6. Documentation of JSON inventory

- [ ] 6.1 Update `design.md` §2.1 fertilizer field table in the foundations or backup design doc referenced by specs (whichever the repo uses as §2.1 source) with the three optional keys — verify `openspec validate --change fertilizer-aqueous-solution-properties` passes.

## 7. Integration check

- [ ] 7.1 Run `npm run ci` and fix any failures — verify full CI green.