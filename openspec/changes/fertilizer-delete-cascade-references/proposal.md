# Proposal: Fertilizer delete with cascade references

## Why

Deleting a fertilizer from the library fails whenever the product is referenced by composition declarations, price history, nutrition program dosages, or dosage snapshots (including orphaned snapshots after row removal). Users expect permanent delete to clean up dependent data so they can remove mistaken or obsolete products without manually editing every program first.

## What Changes

- **BREAKING:** Definitive fertilizer delete MUST succeed when references exist by removing those references in a controlled cascade, instead of refusing with `FERTILIZER_IN_USE`.
- Cascade delete removes: all composition declarations for the fertilizer, all price records for the fertilizer, all dosages whose `fertilizerId` matches (across all programs), all `dosageSnapshots` whose `fertilizerId` matches (including orphans), and the fertilizer id from any program `fertilizerDisplayOrderIds` where present.
- After cascade, the fertilizer record is removed. Nutrient delete rules are unchanged (still blocked when referenced).
- Removing a fertilizer row from a single program (existing editor flow) still preserves snapshots; only **library delete** cascades snapshot removal.
- The fertilizers list delete confirmation MUST warn that programs, compositions, prices, and historical snapshots for that product will be removed.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `domain-foundations`: Replace fertilizer-blocking scenarios under definitive delete with cascade-delete requirements; clarify that per-dosage removal still preserves snapshots.
- `application-architecture`: Fertilizers list delete confirmation and error handling when delete is attempted (no special IN_USE message for fertilizer references after cascade).

## Impact

- **Application:** `deleteFertilizerUseCase` and expanded context (programs, dosages, snapshots, compositions, prices); possible dedicated helper or sub-steps reused from `removeFertilizerFromProgram` patterns.
- **Repositories:** `DosageSnapshotRepository` needs list/remove by fertilizer (IndexedDB index already exists); optional `listByFertilizer` on dosages for efficiency.
- **Composition:** `createFertilizerAppApi` wiring with nutrition-program persistence deps.
- **Presentation:** `FertilizersPage` confirmation copy; remove or simplify `FERTILIZER_IN_USE` branch for delete.
- **Tests:** fertilizer use cases, persistence integration, `remove-fertilizer-from-program` expectations (library delete vs program row removal).