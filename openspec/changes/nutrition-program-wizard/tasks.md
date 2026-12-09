# Tasks

## 1. Domain formulation core

- [x] 1.1 Add `FormulationProblem`, `FormulationResult`, `FieldSpec`, algorithm registry, and week path enum (`identity` | `nnls`) under `src/domain/nutrition-formulation/`; verify `npm run build`.
- [x] 1.2 Implement coefficient column builder: `quantity` 1 at `V_wiz` via `computeDosageNutrientDeliveries`; unit tests for solid and liquid (`npm test`).
- [x] 1.3 Implement identity scaling: `x = x_ref × (V_wiz / V_ref)` when candidate id set equals reference week positive-dose set; tests for 3 L→9 L (2 mL→6 mL, 10 mg N→30 mg N) and `V_wiz = V_ref` replay (`npm test`).
- [x] 1.4 Implement Lawson–Hanson NNLS on reference-target rows only (exclude extra nutrients from **b**); tests for non-negativity and superset candidates not matching reference doses (`npm test`).
- [x] 1.5 Wire NNLS plugin with `zeroDoseThreshold` in planning units (g or mL per fertilizer); verify threshold behavior (`npm test`).
- [x] 1.6 Block or surface unavailable target nutrients when no candidate column can supply them; verify domain test (`npm test`).

## 2. Application use cases

- [x] 2.1 Loader: refresh reference deliveries, build scaled **b**, detect identity vs NNLS per week; tests for scaling and path selection (`npm test`).
- [x] 2.2 Run-formulation use case per week; verify superset uses NNLS (`npm test`).
- [x] 2.3 Create-program-from-wizard: `V_wiz`, copy reference week labels/`sortOrder` count (not fixed 12 when reference differs), positive doses only; integration test (`npm test`).
- [x] 2.4 Expose formulation on composition API; `npm test` application layer regression.

## 3. Presentation wizard UI

- [x] 3.1 Register `/programs/wizard` **before** `/programs/:programId`; navigation from programs list; routing test proves `wizard` is not a program id (`npm test`).
- [x] 3.2 Wizard steps: reference, `V_wiz` (default from reference), candidates, algorithm/parameters; invalidate results when inputs change; component tests.
- [x] 3.3 Results: week selector, target/calc/delta mg and mg/L, extra nutrient icon, identity vs NNLS path hint in help; component tests.
- [x] 3.4 Create program dialog and navigate to detail; block stale results after input change (`npm test`).

## 4. Integration and regression

- [x] 4.1 Integration: identity path 3 L→9 L end-to-end; NNLS path with extra candidate (`npm test`).
- [x] 4.2 Full `npm test` and `npm run build`.

## Workflow follow-up

- Run `openspec validate nutrition-program-wizard` before implementation PR.
- Archive after review and sync specs to main.