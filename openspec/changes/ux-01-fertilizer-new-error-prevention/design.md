# Design: UX-01 — Fertilizer new form error prevention and feedback

## Context

`NewFertilizerPage` and `FertilizerRegistrationFormFields` already implement package physics per `fertilizer-package-physical-properties`. Physical state changes update labels (g vs mL) and domain mapping via `applyPhysicalStateChangeToDetails` without numeric conversion. Nutrient rows load asynchronously; validation runs on submit only. List flash messages use React Router `location.state.flashMessage` on `FertilizersPage`.

## Goals

- Make unit changes visible and force review of package quantity (FN-01).
- Prevent save when composition UI cannot be trusted due to catalog failure (FN-02).
- Move focus to the first validation error on submit (FN-06).
- Confirm successful create on the fertilizers list (FN-07).

## Non-Goals

- Collapsing nutrient list, copy overhaul, edit-page parity for flash/focus unless needed for shared component wiring.
- Changing when empty composition is allowed on successful catalog load.

## Decisions

### D1 — Physical state change notice (FN-01)

- **Trigger:** `physicalState` changes and `packageQuantityValue.trim()` was non-empty before the change.
- **UI:** `warning` `Alert` in Fertilizer Details card; emphasized helper on package quantity field; `ref.focus()` + `scrollIntoView({ block: "nearest" })` on package quantity input.
- **Copy:** State unit change (g ↔ mL), instruct user to verify against the product label, state explicitly that the numeric value was not converted.
- **Clear:** Editing package quantity or changing physical state again clears the notice.
- **Domain:** No changes to `applyPhysicalStateChangeToDetails`.

### D2 — Catalog failure gate (FN-02)

- **Condition:** `nutrientsError !== null` after failed `nutrients.list()`.
- **Save:** `disabled` when catalog error (in addition to loading/submitting).
- **Messaging:** Existing error `Alert` and retry in Nutrients section; add `role="status"` text near actions explaining save is blocked until catalog loads.
- **Success path:** Unchanged — empty composition still allowed when catalog loaded.

### D3 — Validation focus order (FN-06)

Fixed order for first error:

1. `name`
2. `physicalState`
3. `packageQuantityValue`
4. `netWeightGrams`
5. First nutrient row with `nutrientRowErrors`, in `nutrientRows` order (percent, then chemical form select if present).

`FertilizerRegistrationFormFields` exposes `focusFirstValidationError(detailsErrors, nutrientRowErrors)` via `forwardRef` + `useImperativeHandle`. `NewFertilizerPage` calls it synchronously after computing errors when submit validation fails.

Optional: brief `aria-live="polite"` announcement with count of sections with errors (single sentence).

### D4 — Create success flash (FN-07)

```text
navigate("/fertilizers", {
  state: { flashMessage: "\"<name>\" was added to the library." },
});
```

Use trimmed fertilizer name; mirror `NewNutrientPage` wording.

## Risks

- Focus on MUI `Select` may need `inputRef` on the underlying input; test in jsdom.
- `scrollIntoView` in jsdom may be no-op; tests assert `document.activeElement` where possible.