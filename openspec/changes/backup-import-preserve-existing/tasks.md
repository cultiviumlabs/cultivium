# Tasks

## 1. Application — merge plan and import mode

- [x] 1.1 Add `MergeImportSummary` / `MergeImportPlan` types and `buildMergeImportPlan(envelope, localIds)` with referential checks on rows to insert; add unit tests for skip-by-id, empty plan, and broken reference rejection.
- [x] 1.2 Add `prepareMergeImportPreview` and extend import use case with `mode: 'replace' | 'merge'` (merge calls `buildMergeImportPlan` then gateway merge); add use-case tests mirroring replace failure messaging for constraints.

## 2. Infrastructure — gateway merge write

- [x] 2.1 Extend `LocalBackupGateway` with `listLocalIdsByCollection()` (or equivalent) and `mergeEnvelope(plan)` using the same put mapping as `replaceEnvelope` without `clear`; add IndexedDB tests for merge inserts, skip when id exists, atomic rollback on failure, and registry refresh.

## 3. Composition and presentation

- [x] 3.1 Wire `create-local-backup-api` and test helpers with merge preview + `importBackup(..., mode)`; verify existing replace tests still pass.
- [x] 3.2 Update `BackupPage` dialog: show file summary, merge add/skip counts, **Import new records only** and **Replace local data** actions with English copy; manual check cancel leaves DB unchanged.

## Workflow follow-up

- Archive the change after review (`openspec archive backup-import-preserve-existing`) and update main `local-data-and-backup` purpose line to mention both import modes.