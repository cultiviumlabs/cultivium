# Design: UX-02 — Fertilizer form simplification

## Context

`FertilizerRegistrationFormFields` renders all catalog nutrients in one list (`nutrientRows` already sorted with N, P, K, Ca, Mg first). UX-01 added unit-review, save gating, validation focus, and create flash. Composition save still omits zero/empty rows.

## Decisions

### D1 — Nutrient grouping (FN-03)

- **Primary (always visible):** rows whose symbol matches N, P, K, Ca, or Mg (`symbolsMatch`).
- **Secondary (disclosure):** all other rows in existing sort order.
- **UI:** MUI `Accordion` for secondary group; summary label `Micronutrients and other nutrients (N)` with live count.
- **State:** `micronutrientsExpanded` local; auto-expand when focusing a secondary-row validation error or when a secondary row has a field error.
- **DOM:** keep secondary rows mounted when collapsed (`AccordionDetails` without unmount) so focus refs and values persist.

### D2 — Copy (FN-04)

- Page intros (new/edit) describe solids (package g, synced net weight), liquids (mL + net weight g), and % m/m composition optional.
- Details section helper varies by `physicalState`; nutrients section states % m/m explicitly.

### D3 — P/K guidance and preview (FN-05)

- Helper under chemical-form control when symbol is P or K (multi-form nutrients).
- Preview via new `resolveNutrientRowNormalizationPreview` wrapping `resolveCompositionEditorNormalizationPreview` when declared % &gt; 0 and preview status is `ready`.
- Display as secondary `Typography` caption; defaults unchanged.

### D4 — Required fields (FN-08)

- `required` on name, physical state `FormControl`, package quantity, net weight (liquid editable; solid read-only but required).
- Description labeled optional in helper; nutrients header states composition optional.

### D5 — Sum warning (FN-09)

- `sumValidNutrientPercents(rows)` sums parsed values in (0, 100].
- `Alert severity="info"` when sum &gt; 100; `role="status"`; copy references checking the label; never disables save.

## Non-Goals

- Changing `validateNutrientCompositionRows` or persistence.
- Native-select replacement (MUI Select unchanged).