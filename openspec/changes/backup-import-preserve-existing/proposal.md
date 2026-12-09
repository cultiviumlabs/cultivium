# Proposal: Import backup preserving existing records

## Why

Teams often combine data from two environments (for example a colleague’s export and their own local catalog). Today import always wipes the local database, which makes combining backups risky. An additive import mode lets users bring in only records that are not already present locally, matched by entity `id`, without losing work already saved in this browser.

## What Changes

- **Import modes:** Keep full replace import unchanged. Add **import new records only**: after the same file validation, insert backup rows whose `id` is absent locally; skip rows whose `id` already exists (local data wins, no updates).
- **Merge validation:** After contract validation, verify that every record slated for insert has referential integrity against the union of local ids and ids being inserted from the file.
- **UI:** After a valid file is chosen, offer explicit confirmation for replace vs import new only, with English copy and per-mode summaries (file totals; for merge, counts of records to add vs skip per collection).
- **Atomicity:** Merge runs in a single IndexedDB transaction; failure leaves the previous database unchanged.
- **Out of scope:** Updating existing records from the file, field-level merge, conflict resolution UI, and JSON format/version changes.

## Capabilities

### Modified Capabilities

- `local-data-and-backup`: Add incremental import-by-id alongside full replace; UI choice, merge-plan validation, atomic merge write, and outcome messaging.

## Impact

- **Application:** New merge import use case, merge plan/summary types, gateway operation to apply merge without clearing stores.
- **Infrastructure:** `IndexedDbLocalBackupGateway` (read local ids, merge transaction), reference registry refresh unchanged.
- **Presentation:** `BackupPage` confirmation dialog with two actions and merge-specific copy.
- **Tests:** Merge plan validation, round-trip IndexedDB merge, skip-when-id-exists, referential failure, constraint failure (duplicate fertilizer name), empty merge.