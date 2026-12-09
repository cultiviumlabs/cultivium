# Design: Fertilizer delete with cascade references

## Context

See `proposal.md`. Today `deleteFertilizerUseCase` calls `repository.hasReferences(id)` and throws `FERTILIZER_IN_USE`. `PersistedReferenceRegistry.isFertilizerReferenced` counts compositions, dosages, snapshots, and prices. Per-dosage removal (`removeFertilizerFromProgramUseCase`) deletes dosage rows only and intentionally keeps snapshots. IndexedDB already has `byFertilizerId` indexes on `dosages`, `dosageSnapshots`, `fertilizerCompositions`, and `fertilizerPrices`.

## Goals / Non-Goals

**Goals:**

- Library delete removes the fertilizer and all persisted references listed in the spec delta.
- Recompute recipe nutrient deliveries after dosage removals (same as program row removal).
- Strong automated coverage: unit tests with in-memory persistence and at least one IndexedDB integration path.

**Non-Goals:**

- Changing nutrient delete rules or archive behavior.
- Deleting entire nutrition programs automatically.
- Legacy `nutritionTables` rows (stores are sunset); no new dependency on that model.
- Warning UI that enumerates every affected program name (copy stays generic).

## Decisions

1. **Extend `deleteFertilizerUseCase` in place** rather than a separate public API. Expand `DeleteFertilizerUseCaseContext` with nutrition-program dependencies (`programRepository`, `weekRepository`, `recipeRepository`, `dosageRepository`, `snapshotRepository`), plus existing composition and price repositories. Wire them in `createFertilizerAppApi` from the same persistence bundle used for nutrition programs.

2. **Cascade order** (all within one logical operation; IndexedDB: prefer one readwrite transaction per store type or documented multi-step order if repositories stay per-store):
   - List and remove all dosages with `fertilizerId` (use `DOSAGE_INDEX_BY_FERTILIZER` / new `listByFertilizer` on repository).
   - For each affected recipe, call `recomputeAndPersistRecipeNutrientDeliveries` (dedupe recipe ids).
   - For each program that listed the id in `fertilizerDisplayOrderIds`, persist updated order via domain helper (`updateFertilizerDisplayOrder` or strip id and `replace` program).
   - Remove all compositions (`findByFertilizerId` + `remove` each).
   - Remove all prices (`listByFertilizer` + `remove` each).
   - Remove all snapshots (`listByFertilizerId` + `remove` each) — **new** repository methods; untrack in `PersistedReferenceRegistry` on delete.
   - Remove fertilizer row.

3. **Snapshot deletion only on library delete.** Do not change `dosageRepository.remove` behavior. Add `remove`/`listByFertilizerId` to `DosageSnapshotRepository` and implementations (in-memory + IndexedDB).

4. **UI copy** on `FertilizersPage`: replace generic “cannot be undone” delete description with explicit cascade text; drop the special-case `IN_USE` message for delete (code may remain for other callers until unused). Align with `nutrition-programs-list-delete` dialog patterns (`ConfirmActionDialog`, `confirmColor="error"`).

5. **Tests:** Update `fertilizers.use-cases.test.ts` and `remove-fertilizer-from-program.test.ts` — library delete after program usage should succeed and clear snapshots; program-only removal still leaves snapshots until library delete. Add persistence test mirroring `indexeddb-app-persistence.test.ts` delete path.

## Risks / Trade-offs

- **[Risk] Historical snapshots lost on library delete** → Mitigation: confirmation dialog states snapshots are removed; archive remains the soft-retention path.
- **[Risk] Partial cascade if a step fails mid-flight** → Mitigation: implement removal in deterministic order; use repository-level operations already used elsewhere; add integration test that asserts no dangling dosages referencing deleted fertilizer.
- **[Risk] Wider composition API context** → Mitigation: keep delete orchestration in one use case file; avoid leaking cascade into presentation.

## Migration Plan

No data migration. Existing users who could not delete fertilizers gain cascade on next deploy. No backup schema version change unless export/import tests reveal orphaned snapshot expectations — run backup tests after implementation.

## Open Questions

_None._