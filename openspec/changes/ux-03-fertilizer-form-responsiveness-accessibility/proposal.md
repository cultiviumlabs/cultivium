# Proposal: UX-03 — Fertilizer form responsiveness, accessibility, and interaction efficiency

## Why

After UX-01 and UX-02, the add and edit fertilizer registration flows still suffer from mobile reachability of primary actions, redundant error and loading feedback, minor copy inconsistency with the nutrient module, and a nutrient grid that can crowd percentage inputs on narrow viewports. These are presentation-only changes on `/fertilizers/new` and `/fertilizers/:id/edit`.

## What Changes

- **FN-10:** Sticky bottom action bar on small viewports so Save and Cancel stay reachable without duplicating controls; form bottom padding so fields and errors are not covered; safe-area inset support; desktop layout unchanged.
- **FN-13:** Duplicate-name and other field-mapped submit errors show at the field only; form-level alerts only when they add information beyond inline errors.
- **FN-14:** Sentence-case page titles aligned with nutrient flows (`Add fertilizer`, `Edit fertilizer`); Save labels stay `Save fertilizer` / `Save changes` per create vs edit convention.
- **FN-16:** Single loading affordance on the primary Save button (spinner in button, `aria-busy`); remove redundant page-level progress indicator.
- **FN-17:** Nutrient composition rows stack on extra-small viewports and use a flexible minimum width for the percent column from `md` up.
- **Accessibility:** Match edit submit validation focus behavior to create; polite status for validation redirect; saving state exposed to assistive technologies.

**Out of scope:** FN-11, FN-12, FN-15, domain/persistence changes, nutrient module screens.

## Capabilities

### Modified Capabilities

- `application-architecture`: Presentation requirements for fertilizer registration create and edit flows.

## Impact

- Shared form actions component or equivalent styling on both pages.
- `resolveSubmitFieldErrors`, `fertilizer-registration-form-fields.tsx`, `NewFertilizerPage.tsx`, `EditFertilizerPage.tsx`, tests.