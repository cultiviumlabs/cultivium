# Proposal: Delete nutrition program from programs list

## Why

Users can create and open nutrition programs but cannot remove obsolete or mistaken programs from the list. A destructive action with confirmation matches list patterns elsewhere in the app (fertilizers, nutrients) and keeps local data manageable.

## What Changes

- Add a trailing **Actions** column on the nutrition programs list with a per-row delete control (icon button with tooltip and accessible label).
- Require **ConfirmActionDialog** before deleting; dialog copy names the program and states permanence.
- Expose **`delete(programId)`** on the nutrition programs application API; implementation removes the program and all dependent weeks, recipes, and dosages (same cascade as removing each week).
- On success, refresh the list without a full page reload; show English error feedback on failure without dropping other rows.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `application-architecture`: Programs list screen delete affordance, confirmation, and English copy.
- `domain-foundations`: Application support for deleting an entire nutrition program with referential cleanup.

## Impact

- **Application:** `delete-nutrition-program` use case; wire into `createNutritionProgramAppApi`.
- **Presentation:** `NutritionProgramsPage`, `ConfirmActionDialog`, test helpers.
- **Tests:** Use-case test for cascade delete; page tests for dialog and API call.