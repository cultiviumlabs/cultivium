# Design: Import backup preserving existing records

## Context

See `proposal.md`. Import today: validate JSON envelope → user confirms replace → `gateway.replaceEnvelope` clears all nine IndexedDB stores and writes the file. Validation is file-internal only (`validate-backup-envelope`, `assertPersistedEnvelopeIntegrity`). UI is a single confirm on `BackupPage`.

## Goals / Non-Goals

**Goals:**

- Add **merge import**: insert backup rows per collection when `id` is not already in the local store; never update or delete local rows.
- Validate merge plan (refs satisfied by local ∪ incoming inserts) before any write.
- Single read/write transaction for merge; reuse existing constraint-error messaging patterns.
- UX: after file validation, user picks **Import new records only** vs **Replace local data**, with additive counts (to add / skipped).

**Non-Goals:**

- Upsert, diff UI, per-field merge, deleting local-only data, changing export format, background sync.

## Decisions

### 1. Mode as explicit application parameter

**Choice:** `importLocalBackupUseCase(envelope, gateway, { mode: 'replace' | 'merge' })` (or dedicated `mergeLocalBackupUseCase` sharing helpers).

**Rationale:** Keeps presentation explicit; replace path stays one line to `replaceEnvelope`.

**Alternative:** Implicit merge when local DB non-empty — rejected (surprising, no full replace without extra step).

### 2. Merge plan computed in application layer

**Choice:** New module (e.g. `merge-backup-plan.ts`) that:

1. Takes validated `CultiviumBackupEnvelope` plus `LocalBackupGateway.listIdsByCollection()` (or `readEnvelope` subset of ids only).
2. For each collection key in `BACKUP_COLLECTION_KEYS`, partitions file rows into `toInsert` (id ∉ local) and `skipped` (id ∈ local).
3. Builds `availableIds` = ⋃ local ids ∪ ids in all `toInsert` sets.
4. Runs the same referential checks as file validation, but only on `toInsert` rows, requiring refs ∈ `availableIds`.
5. Returns `MergeImportPlan` (per-collection insert lists + `MergeImportSummary` counts).

**Rationale:** Testable without IndexedDB; gateway stays dumb I/O.

**Alternative:** Validate only at IndexedDB put time — rejected (opaque failures, harder to message pre-confirm).

### 3. Gateway `mergeEnvelope(plan)` without clear

**Choice:** Extend `LocalBackupGateway` with `mergeEnvelope(plan: MergeImportPlan)` (or accept envelope + plan). Transaction: `readwrite` on all nine stores; **no** `clear()`; `put` only rows in `toInsert`, same mapping as `replaceEnvelope` (week `nutritionProgramId` → `programId`, strip dosage reference volume fields, fertilizer `nameKey`, etc.). Refresh reference registry after commit like replace.

**Rationale:** Atomicity and identical persistence shape as full import.

### 4. Pre-confirm preview requires local ids

**Choice:** After `validateBackupText`, UI calls `prepareMergeImportPreview(envelope)` → `{ fileSummary, mergeSummary }` where `mergeSummary` has per-collection `toAdd` / `skipped`. On slow devices this is one readonly IDB pass; acceptable on backup page.

**Alternative:** Show file counts only until user clicks merge — rejected (user cannot judge outcome).

### 5. Insert order

**Choice:** Same collection order as `replaceEnvelope`: nutrients → fertilizers → compositions → prices → programs → weeks → recipes → snapshots → dosages.

**Rationale:** Matches FK direction; snapshots before dosages.

### 6. UI pattern

**Choice:** Replace `ConfirmActionDialog` single confirm with a dialog (or two-step) showing:

- File totals (`formatSummary`).
- For merge button label: **Import new records only**; secondary/destructive: **Replace local data**.
- Merge path shows second line: `Adding: … · Skipping (already local): …` per collection or aggregated.

Use distinct confirm colors: error for replace, primary for merge. Loading disables both.

**Rationale:** Meets spec; clear prevention of accidental full wipe.

## Risks / Trade-offs

- **[Risk] Silent skip hides stale backup copy of same id** → Mitigation: skipped counts in UI; document that local wins.
- **[Risk] Name/composition unique indexes fail on new id** → Mitigation: reuse `ConstraintError` message; atomic transaction.
- **[Risk] Large local DB slows id scan** → Mitigation: read only `id` via cursor/getAll keys if needed later; nine stores acceptable for typical data.
- **[Risk] Partial subgraph in file** → Mitigation: merge-plan referential validation rejects before write.

## Migration Plan

Ship in one release: no JSON migration. Existing replace flow unchanged. Update main spec purpose line on archive to mention both import modes.

## Open Questions

None — id-level skip and local-wins are fixed by product request.