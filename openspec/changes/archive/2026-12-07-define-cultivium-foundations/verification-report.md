# Verification report — `define-cultivium-foundations`

**Date:** 2026-12-07  
**Method:** Manual `openspec-verify-change` equivalent (skill not installed; no `verify` artifact in `spec-driven` schema).  
**Evidence:** Change specs + `openspec/specs/`, `src/`, Vitest (`npm test -- --run`: **49 files, 313 tests passed**), `openspec validate --changes --strict --json`.

## OpenSpec bookkeeping

| Check | Result |
| --- | --- |
| Planning artifacts (proposal, design, specs, tasks) | Complete |
| `tasks.md` checkboxes | 76/76 `[x]` (`openspec list` → `status: complete`) |
| `implementation-reconciliation.md` | **Stale** — executive summary predates P1/backup work; do not use for gaps |
| Main specs synced | **Complete** — `domain-foundations`, `nutrition-program-editor`, `application-architecture`, `local-data-and-backup` under `openspec/specs/` |
| Archive readiness (`openspec validate --strict`) | **Ready** — change uses `skip_specs: true` after manual sync; see `SPEC-SYNC.md` |

### Archive (tooling)

**Resolved (2026-12-07 sync):** Main specs updated; change `skip_specs: true` avoids duplicate ADDED merge. Strict validation may still WARN on long requirement text in main specs (style; not runtime).

## Requirement coverage summary

| Capability (change delta) | Requirements | Concluído | Parcial | Não / N/A |
| --- | ---: | ---: | ---: | ---: |
| `domain-foundations` | 52 | 48 | 3 | 1 |
| `application-architecture` | 12 | 9 | 3 | 0 |
| `local-data-and-backup` | 10 | 9 | 1 | 0 |
| **Total** | **74** | **66** | **7** | **1** |

“Não / N/A” = **Limites do motor fora deste change** (aggregated recipe nutrients correctly absent).

Legend: **Concluído** = behavior covered in domain/application/infra + at least one automated test or direct structural evidence; **Parcial** = implemented but missing spec scenario (often UI or audit depth).

---

## Gaps — should fix before archive (functional)

**Resolved (2026-12-07 apply):**

1. **Dosage cost UI** — `DosageCostConsultPanel` on `NutritionProgramDetailPage` when a spreadsheet cell is focused; uses `formatDosageCostLine`, `snapshotOriginUserLabel`, and migration capture notice.
2. **Pre-migration confirm** — `awaiting_confirmation` status when legacy migration has non-blocking warnings only; `LegacyMigrationConfirmDialog` + `legacyMigration.confirmPending()` before persisting; zero-warning path still auto-migrates on startup.

---

## Gaps — acceptable residual / test debt (document in archive notes)

| Item | Spec / task | Evidence | Note |
| --- | --- | --- | --- |
| Precisão numérica dosage | Scenario 10 g / 300 L | `nutrition-programs.test.ts` uses 1 g / 3 L with tolerance | Behavior likely OK; add scenario test for parity |
| Política numérica em preço/dosagem | Tasks 3.4 | Tolerance in composition + dosage normalization tests | No dedicated price-calculation tolerance suite |
| Backup import UI confirm/cancel | `local-data-and-backup`, task 7.2 | `BackupPage` uses `ConfirmActionDialog`; **no** component/E2E test | Manual QA |
| GitHub Pages live smoke | Task 8.2 | `deploy-github-pages.yml` + `github-pages-smoke.test.ts` (dist only with `GITHUB_PAGES_SMOKE=1`) | CI deploy not exercised in this run |
| Acessibilidade WCAG 2.2 AA | `application-architecture` | MUI defaults + some `aria-*` on lists | No formal audit |
| English in OpenSpec prose | `application-architecture` | Change/main specs mix PT/EN | UI/code messages largely EN (`user-facing-messages.ts`); domain uses `pt-BR` only for **case folding**, not user strings |

---

## Verified implemented (high-signal)

- **Nine-collection model:** IndexedDB v8 stores (`db-schema.ts`); `IndexedDbLocalBackupGateway` export/restore in one transaction; envelope validation (`backup-validation-scenarios.test.ts`, `validate-backup-envelope.ts`).
- **P1 domain:** programs, weeks, recipes, dosages, snapshots, prices — domain + application tests (`nutrition-programs.test.ts`, `dosages.use-cases.test.ts`, `dosage-snapshots.test.ts`, `fertilizer-prices.use-cases.test.ts`).
- **Legacy migration:** `run-legacy-nutrition-tables-migration` + tests; blocked path surfaces English issues; sunset stores per design §11.
- **Snapshots lifecycle:** create, USER_REVISION, replace fertilizer, duplicate program — covered in domain/application tests.
- **Composition engine:** g/L ↔ mg/L, m/m ↔ m/v with density, stoichiometry — `fertilizer-composition.test.ts`.
- **Dosage normalization g/L and mL/L:** `dosage-normalization.ts` + tests.
- **Archive lifecycle nutrients/fertilizers:** `archive-lifecycle.use-cases.test.ts`.
- **Nutrient CRUD UI:** `/nutrients/new`, list, edit routes and tests.
- **English UI policy:** routes and user-facing errors predominantly English.

---

## Verdict

| Dimension | Assessment |
| --- | --- |
| **Implementation vs normative behavior** | Functional UI gaps from this report addressed; residual test/audit debt remains in table below |
| **Tasks.md honesty** | Checkboxes all `[x]`; tasks **3.4** and **3.10** footnotes still mark partial depth — consistent with this report |
| **Ready to archive** | **Closer** — resolve **domain-foundations** delta merge, sync `application-architecture` + `local-data-and-backup` into `openspec/specs/`, refresh `implementation-reconciliation.md` |

## Recommended next steps

1. **`openspec-apply-change`** — wire dosage cost/migration labels in program UI; optional migration confirm flow.
2. **`openspec sync`** / reconcile `domain-foundations` delta vs main spec, then **`openspec-archive-change`**.
3. Update **`implementation-reconciliation.md`** from this report (or replace executive summary with pointer to `verification-report.md`).