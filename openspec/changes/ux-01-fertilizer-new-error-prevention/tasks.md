# Tasks

## 1. OpenSpec and presentation — FN-01 physical state unit review

- [x] 1.1 Add unit-change notice, helper text, and package quantity focus in `FertilizerRegistrationFormFields` without altering `applyPhysicalStateChangeToDetails` — verify tests for g↔mL switch with prefilled quantity.

## 2. Presentation — FN-02 catalog failure gate

- [x] 2.1 Disable save and explain unavailability when `nutrientsError` is set on `NewFertilizerPage` — verify test that save stays disabled and empty-composition save still works when catalog loads.

## 3. Presentation — FN-06 validation focus

- [x] 3.1 Expose `focusFirstValidationError` from registration form fields and call from `NewFertilizerPage` on failed submit — verify tests for name and nutrient percent focus.

## 4. Presentation — FN-07 success flash

- [x] 4.1 Navigate to `/fertilizers` with `flashMessage` after successful create — verify test for location state and list snackbar when integrated in flow.

## 5. Verification

- [x] 5.1 Run `npx tsc --noEmit`, `npm test`, and `npm run build`.