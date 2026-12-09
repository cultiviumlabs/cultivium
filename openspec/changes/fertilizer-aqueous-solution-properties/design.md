# Design

## Context

The fertilizer entity already models package physics (`physicalState`, package quantity, net weight) in domain code and registration UI. Nutrient delivery and snapshots do not need aqueous-solution metadata. Backup parsing uses an allow-list of keys per fertilizer (`FERTILIZER_BACKUP_KEYS`) and rejects unknown properties. See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**

- Persist three optional catalog fields with clear JSON names and domain validation.
- Keep imports and existing IndexedDB rows valid when fields are omitted.
- Enforce “solubility only for solids” in domain and UI.
- Expose fields on `/fertilizers/new` and `/fertilizers/:id/edit` with MUI patterns used elsewhere.

**Non-Goals:**

- Capturing these values on dosage snapshots.
- Using solubility, pH, or EC in formulation, week summaries, or warnings.
- Localizing JSON field names or enum values.
- Bulk-editing seed data files.

## Decisions

### 1. JSON and domain field names

| Concept | Field | Type when present |
|--------|--------|-------------------|
| Solubilidade em água a 20 °C | `waterSolubilityGramsPerLiterAt20C` | integer ≥ 0 |
| pH (solução aquosa 1 %) | `aqueousSolutionPhOnePercent` | finite number, 0–14 inclusive |
| Condutividade elétrica (1 g/L ou 1 mL/L) | `aqueousSolutionConductivityMicrosiemensPerCm` | integer ≥ 0 |

Rationale: camelCase matches backup and entity style; units are fixed in the name so backups stay self-describing without a parallel unit enum.

Alternatives: nested `aqueousSolution: { ... }` object — rejected to minimize backup churn and mirror optional top-level `description`.

### 2. Optional absence

`undefined` / omitted in JSON means not informed. Domain types use optional properties. Import MUST NOT require the keys. Export includes a key only when a value is stored (same pattern as `description`).

### 3. Solubility and physical state

- On create/update, if `physicalState` is `LIQUID`, `waterSolubilityGramsPerLiterAt20C` MUST be absent; reject save if a value is supplied.
- When the user changes physical state from `SOLID` to `LIQUID` in the form, clear solubility in form state before submit (same pattern as solid net-weight sync).
- pH and conductivity are allowed for both solids and liquids.

### 4. Numeric validation

- Integers: after parsing user input, value MUST satisfy `Number.isInteger(n)` and `n >= 0`. Reject non-integer strings (e.g. `12.5` for solubility or EC).
- pH: finite, `0 <= pH <= 14`. Allow decimal fractions (no fixed decimal-place cap in domain; UI may use `inputMode="decimal"` and reasonable `step`).
- Empty optional inputs clear the persisted field.

Domain error codes: add focused codes alongside existing `FertilizerErrorCode` entries; map to English field errors in the form model.

### 5. Layering

- Validation rules live in `fertilizer.ts` (create, update, rehydrate/assert) so backup import can reuse the same predicates or shared validators extracted next to the entity.
- Form model maps string inputs ↔ domain numbers and runs the same rules via `createFertilizer`/`updateFertilizer` dry-run or explicit validators used today for package fields.
- IndexedDB repository maps optional columns read/write without a breaking schema version if the store already allows extra properties; if the DB layer strips unknown keys, extend the stored shape only.

### 6. UI placement

Add a short “Aqueous solution properties (optional)” subsection under existing package physics on the registration form: three `TextField`s with persistent labels and unit hints in label or helper text (English UI per project convention). Solubility row not rendered when physical state is Liquid.

## Risks / Trade-offs

- **[Main spec drift on fertilizer density vs package physics]** → This change adds requirements only for the new fields; archiving `fertilizer-package-physical-properties` remains separate. Implementation follows live code, not stale main-spec density text.
- **[Strict integer UX]** → Users typing decimals for g/L or μS/cm get field errors; helpers state “whole number”.
- **[pH range 0–14]** → Extreme or vendor-reported outliers are rejected; document in helper that values follow a standard 1% solution reading.

## Migration Plan

No user migration: existing rows load with all three fields undefined. Deploy is a normal app release. Rollback: older app versions ignore unknown JSON keys on import if they already allow legacy keys only — users on old builds cannot edit new fields but data remains in JSON until opened by a new build.

## Open Questions

_None — scope and types are fixed by the product request._