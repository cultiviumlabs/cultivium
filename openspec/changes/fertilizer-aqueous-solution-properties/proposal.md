# Proposal: Optional aqueous-solution properties on fertilizer registration

## Why

Agronomic product datasheets often report water solubility (for solids), pH, and electrical conductivity of a standard dilute solution. Storing these optional fields in the fertilizer catalog lets users document label data without affecting nutrient math, and keeps older backups and seed imports valid when the fields are absent.

## What Changes

- **Domain:** Add three optional fertilizer fields with validation: water solubility at 20 °C in g/L (integer, solids only); pH of a 1% aqueous solution (finite decimal); electrical conductivity of a 1 g/L or 1 mL/L aqueous solution in μS/cm (integer).
- **Backward compatibility:** Existing records and JSON imports without these fields remain valid; absence means “not informed”.
- **Solids rule:** Water solubility MUST NOT be stored on liquid fertilizers; switching physical state to liquid clears solubility on save.
- **UI:** Show the three fields on create/edit fertilizer (solubility hidden for liquids), mark optional, show units in labels/helpers, validate inline like other detail fields.
- **Persistence and backup:** IndexedDB fertilizer records and backup `fertilizers` entries accept the new optional keys; export round-trips values when present.
- **Out of scope:** Dosage snapshots, nutrient delivery, program editor, and pricing do not consume these fields in this change.

## Capabilities

### New Capabilities

_(none)_

### Modified Capabilities

- `domain-foundations`: Optional aqueous-solution fields on the fertilizer entity, validation, and physical-state coupling for solubility.
- `local-data-and-backup`: `fertilizers` JSON inventory, import validation, and export for the new optional fields.
- `application-architecture`: Fertilizer registration create/edit presentation for the optional aqueous-solution inputs.

## Impact

- **Domain:** `fertilizer.ts`, tests; no snapshot or formulation changes.
- **Application:** `validate-backup-envelope.ts`, backup types, create/update fertilizer use cases if they map fields explicitly.
- **Infrastructure:** IndexedDB fertilizer row mapping (optional columns).
- **Presentation:** `new-fertilizer-form-model.ts`, `fertilizer-registration-form-fields.tsx`, page tests.
- **Data:** `data/brazilian-fertilizers.json` MAY gain fields over time but is not required for this change.