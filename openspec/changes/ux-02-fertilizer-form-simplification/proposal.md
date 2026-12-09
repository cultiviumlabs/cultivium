# Proposal: UX-02 — Fertilizer form simplification

## Why

After UX-01, the add/edit fertilizer registration form still overloads users with a full nutrient catalog, inconsistent package terminology, limited P/K chemical-form guidance, uneven required-field cues, and no feedback when declared percentages sum above 100%. These are presentation concerns shared by `/fertilizers/new` and `/fertilizers/:id/edit` via `FertilizerRegistrationFormFields`.

## What Changes

- **FN-03:** Show N, P, K, Ca, Mg by default; collapse remaining nutrients under “Micronutrients and other nutrients” with count; keyboard-accessible disclosure; preserve order and persistence rules.
- **FN-04:** Align page and section copy with solid (g) vs liquid (mL) package rules and % m/m composition.
- **FN-05:** Contextual P/K chemical-form helpers; optional normalized preview when % &gt; 0 using existing domain preview logic.
- **FN-08:** Consistent required/optional signaling on details fields; composition remains optional.
- **FN-09:** Non-blocking info/warning when sum of valid entered percents exceeds 100%.

**Out of scope:** UX-03, domain/persistence changes, pricing-only edit features, unrelated screens.

## Capabilities

### Modified Capabilities

- `application-architecture`: Presentation requirements for fertilizer registration and edit forms.

## Impact

- `fertilizer-registration-form-fields.tsx`, `new-fertilizer-form-model.ts` (thin preview/sum helpers), `NewFertilizerPage.tsx`, `EditFertilizerPage.tsx`, tests.