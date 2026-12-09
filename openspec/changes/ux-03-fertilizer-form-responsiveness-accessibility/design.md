# Design: UX-03 — Fertilizer form responsiveness, accessibility, and interaction efficiency

## Context

`FertilizerRegistrationFormFields` is shared by create and edit. UX-01 added validation focus on create only; UX-02 added micronutrient disclosure and reduced list length. Primary actions still sit after the full form in document order, which on mobile places Save below the nutrients panel.

## Decisions

### D1 — Sticky actions on small viewports (FN-10)

- Extract `FertilizerRegistrationFormActions` used by both pages.
- **`md` and up:** actions inline at the end of the form (current placement).
- **Below `md`:** `position: fixed` footer with top border, background paper, elevation; `padding-bottom` uses `env(safe-area-inset-bottom)`.
- One submit button pair only; desktop footer hidden on `xs`–`sm`, mobile fixed footer hidden on `md+`.
- Form root `pb` on small screens (~96px) so validation helpers and accordion content clear the bar.
- Catalog-unavailable hint on create stays adjacent to actions in both layouts.

### D2 — Submit error surfacing (FN-13)

- `resolveSubmitFieldErrors`: `NAME_DUPLICATE` and domain errors mapped to a single details field return `detailsErrors` only (no `formMessage`).
- Composition application errors that already set `compositionSectionMessage` omit duplicate `formMessage`.
- Pages render top `Alert` only when `formMessage` is set (non-field-only failures).

### D3 — Copy (FN-14)

- H1: `Add fertilizer` / `Edit fertilizer` (sentence case, parallel to nutrient screens).
- Buttons: `Save fertilizer` (create), `Save changes` (edit, parallel to `EditNutrientPage`), `Cancel` unchanged.

### D4 — Saving state (FN-16)

- Primary Save uses MUI `Button` with `startIcon={<CircularProgress size={16} />}` when submitting, `disabled`, and `aria-busy={true}`.
- Remove standalone centered `CircularProgress` below actions.
- Optional visually hidden `role="status"` `aria-live="polite"` when saving starts (create already has validation status pattern).

### D5 — Nutrient row grid (FN-17)

- `gridTemplateColumns`: single column below `md`; three columns from `md` with `minmax(7rem, 9rem)` for percent instead of fixed `100px`.
- Normalization caption remains full-width row.

### D6 — Edit validation focus (accessibility)

- `EditFertilizerPage` uses `FertilizerRegistrationFormFieldsHandle` and the same focus + off-screen validation status message as create on failed client validation.

## Non-Goals

- Changing validation rules or persistence.
- Sticky actions on nutrient or other unrelated forms.