# Tasks

## 1. Persistence contracts

- [x] 1.1 Add `listByFertilizerId` and `remove` to `DosageSnapshotRepository` with in-memory and IndexedDB implementations (registry untrack on remove) — verify `npm test` for any new repository tests.
- [x] 1.2 Add `listByFertilizer` to `DosageRepository` (IndexedDB uses `DOSAGE_INDEX_BY_FERTILIZER`) and mirror in-memory — verify unit tests for listing dosages by fertilizer.

## 2. Delete use case cascade

- [x] 2.1 Expand `DeleteFertilizerUseCaseContext` and implement cascade in `delete-fertilizer.ts` (dosages + recipe recompute + display order + compositions + prices + snapshots + fertilizer) — verify updated `fertilizers.use-cases.test.ts` and `remove-fertilizer-from-program.test.ts`.
- [x] 2.2 Wire nutrition, composition, price, and snapshot repos in `createFertilizerAppApi` / app composition root — verify TypeScript build (`npm run build`).

## 3. IndexedDB integration

- [x] 3.1 Extend `indexeddb-app-persistence.test.ts` (or focused test) so delete succeeds when fertilizer has composition and program dosage — verify `npm test` for that file.

## 4. Presentation

- [x] 4.1 Update `FertilizersPage` delete confirmation copy and remove obsolete `FERTILIZER_IN_USE` delete branch — verify `FertilizersPage.test.tsx` if present or add assertion for new description text.
- [x] 4.2 Adjust `user-facing-messages.ts` / tests only if `IN_USE` is no longer thrown on delete — verify tests pass.

## Workflow follow-up

- Archive the change and sync specs after implementation review.