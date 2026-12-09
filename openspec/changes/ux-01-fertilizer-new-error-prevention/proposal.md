# Proposal: UX-01 — Fertilizer new form error prevention and feedback

## Why

The UX audit of `/fertilizers/new` found gaps that let users save inconsistent package data, submit while the nutrient catalog failed, miss validation errors on a long form, and leave creation without clear success feedback. These issues are presentation-only; domain rules and persistence stay unchanged.

## What Changes

- **FN-01:** When physical state changes and package quantity already has a value, show explicit unit-change messaging, ask the user to verify against the label, focus package quantity, and never auto-convert the number.
- **FN-02:** When nutrient catalog load fails, keep retry, block save, and explain why save is disabled. Saving without composition remains allowed when the catalog loads successfully.
- **FN-06:** On failed submit validation, focus and scroll the first invalid field (details or nutrient composition), preserving inline errors and keyboard/AT support.
- **FN-07:** After successful create, navigate to `/fertilizers` with the existing `flashMessage` location state pattern (same family as `NewNutrientPage` and `EditFertilizerPage`).

**Out of scope:** FN-03 and other audit items, form redesign, domain or backup contract changes, pricing on new registration.

## Capabilities

### Modified Capabilities

- `application-architecture`: Presentation requirements for the add-fertilizer registration flow (feedback, validation focus, gated submit on catalog failure).

## Impact

- **Presentation:** `NewFertilizerPage.tsx`, `FertilizerRegistrationFormFields.tsx`, small focus helper if needed.
- **Tests:** `NewFertilizerPage.test.tsx` (and focused unit tests if helper extracted).
- **OpenSpec:** Delta under `application-architecture`; archive and sync after approval.