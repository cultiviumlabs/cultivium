# Tasks

## 1. OpenSpec alignment

- [x] 1.1 Confirm FN-10, FN-13, FN-14, FN-16, FN-17 still apply after UX-01 and UX-02 (document in implementation; no duplicate fixes).

## 2. Submit error and copy model

- [x] 2.1 Update `resolveSubmitFieldErrors` for field-primary errors — unit tests for duplicate name and composition-only messages.

## 3. Shared form actions and pages

- [x] 3.1 Add `FertilizerRegistrationFormActions` with sticky mobile footer and safe-area padding.
- [x] 3.2 Wire create and edit pages: loading on Save button, remove redundant spinner, sentence-case titles, edit validation focus.

## 4. Nutrient grid responsiveness

- [x] 4.1 Adjust nutrient row grid breakpoints and percent column min width in `FertilizerRegistrationFormFields`.

## 5. Tests and verification

- [x] 5.1 Update page tests for copy, duplicate-name alert deduplication, and mobile action footer.
- [x] 5.2 Run `npx tsc --noEmit`, `npm test`, and `npm run build`.