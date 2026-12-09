# Implementation reconciliation — `define-cultivium-foundations`

**Date:** 2026-12-07  
**Scope:** Audit and documentary sync only (no code changes).  
**Evidence:** `src/` (TypeScript), 22 Vitest files, 246 passing tests, OpenSpec change artifacts.

## Status legend

| State | Meaning |
| --- | --- |
| **Concluído** | Requirement or task is implemented, verifiable in code/tests. |
| **Parcialmente concluído** | Substantial implementation exists; spec gaps listed. |
| **Não implementado** | No corresponding implementation. |
| **Não verificável** | Could not confirm without deploy, manual browser run, or missing automation. |
| **Obsoleto** | Superseded by a later documented decision (none formalized in OpenSpec yet). |

**Checkbox rule (in `tasks.md`):** `[x]` only when **Concluído**. Partial work stays `[ ]` with a status tag.

## Executive summary

> **2026-12-07 (evening):** Superseded for gap analysis by [`verification-report.md`](./verification-report.md). The table below is **historical** (pre-P1 implementation audit).

| Area | Approx. completion vs this change |
| --- | --- |
| Specification artifacts (section 0) | 100% documentation |
| Project shell, layers, MUI, hash routing | ~85% |
| Nutrients (domain → persistence; UI list only) | ~80% |
| Fertilizers + compositions (domain → UI) | ~85% |
| Programs / weeks / recipes / dosages / snapshots (spec model) | ~0% |
| Provisional `nutritionTables` / `nutritionTableRows` | ~60% of *their own* slice; **not spec-aligned** |
| Prices | 0% |
| Backup / import (9-collection JSON) | 0% |
| Publication pipeline (CI → GitHub Pages) | ~0% (Vite `base` only) |

**Current status:** Use **`verification-report.md`** before archive. OpenSpec CLI lists **76/76** tasks complete; archive is blocked on spec delta merge + residual UI gaps documented there.

## Documented vs code: provisional persistence model

The **normative** model in `design.md` / `specs/` uses nine backup collections including `nutritionPrograms`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`, and `fertilizerPrices`.

The **current IndexedDB schema** (`src/infrastructure/persistence/indexeddb/db-schema.ts`, version 2) persists **five** object stores:

- `nutrients`, `fertilizers`, `fertilizerCompositions` — aligned with the spec.
- `nutritionTables`, `nutritionTableRows` — **not** in the backup contract; flat “table + row” model without `activeSnapshotId`, weeks, or recipes.

There is **no** formal OpenSpec change superseding P1/J1. This is **implementation ahead of spec alignment**, not **Obsoleto**. Resolution requires either implementing the spec model or a **new change** that revises P1 and `design.md` §2.1.

---

## Section 0 — Specification tasks (documentation)

| Task | State | Evidence |
| --- | --- | --- |
| B2.1–B2.4 | Concluído | `design.md`, `domain-foundations/spec.md` |
| D1.1–D1.3 | Concluído | Same |
| D2.1–D2.3 | Concluído | Same + `local-data-and-backup/spec.md` |
| P1.1–P1.4, P1.6–P1.7 | Concluído | Spec prose complete |
| P1.5 | Concluído | Fluxo programa → snapshot, órfãos, importação JSON e integridade referencial |
| J1.1–J1.5 | Concluído | `design.md` §2.1, `local-data-and-backup/spec.md` |

---

## Section 1 — Project and layers

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 1.1 | Concluído | `src/{domain,application,infrastructure,composition,presentation}` |
| 1.2 | Concluído | `presentation/theme/app-theme.ts` |
| 1.3 | Concluído | `@mui/icons-material` in nav and screens |
| 1.4 | Concluído | `vite.config.ts` `base: "/cultivium/"` |
| 1.5 | Concluído | `HashRouter` in `AppBootstrap.tsx` |
| 1.6 | Concluído | `AppShell`, routes, `ThemeProvider` |
| 1.7 | Concluído | Fertilizers, nutrients (list + create/edit), backup/restore aligned to §8 (feedback, forms, lists, responsiveness, a11y basics) |
| 1.8 | Concluído | `design.md` §9, `application-architecture/spec.md` |
| 1.9 | Parcialmente concluído | UI/routes/messages largely English (`user-facing-messages.ts`); domain internal strings still Portuguese |

---

## Section 2 — Domain model and identity

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 2.1 | Concluído | `domain/nutrients/nutrient.ts`, tests |
| 2.1a | Concluído | `atomic-mass-table.ts`, create rules |
| 2.1b | Concluído | `seed.ts`, IndexedDB `ensureNutrientSeed` |
| 2.1c | Concluído | Entity + CRUD + archive + delete (`domain/fertilizers`, UI); block new P1 dosage/program line without composition (`add-dosage`, `add-fertilizer-to-program`); snapshot `fertilizerName` immutable on rename (tests in `archive-lifecycle`) |
| 2.2 | Concluído | `fertilizer-composition.ts` |
| 2.3 | Concluído | `chemical-form*.ts`, use cases |
| 2.4 | Concluído | `stoichiometric-normalization.ts`, tests |
| 2.5 | Concluído | `density-grams-per-liter.ts`, `concentration-conversion.ts` |
| 2.6 | Parcialmente concluído | Spec entities **não implementados**. Provisional: `nutritionTables` + `nutritionTableRows` (domain, use cases, IndexedDB); **no** `weeks`/`recipes`/`programId`/`sortOrder` per program |
| 2.7 | Não implementado | No `fertilizerPrices` domain or persistence |
| 2.8 | Não implementado | No price absence model |
| 2.9 | Não implementado | No `dosageSnapshots` / `activeSnapshotId` |
| 2.10 | Parcialmente concluído | Archive/unarchive nutrients & fertilizers in use cases; block archived nutrient on **new composition** — yes. Block archived fertilizer / nutrient on **new dosage** — no. Snapshots N/A |
| 2.11 | Concluído | Unique pair index + use case |
| 2.12 | Não implementado | Spec program/week/recipe rules; rows allow multiple same fertilizer per table; no week `sortOrder` uniqueness |

---

## Section 3 — Domain rules and operations

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 3.1 | Parcialmente concluído | Positive finite `quantity` / `referenceVolume` on `NutritionTableRow` only; not spec `dosages` |
| 3.2 | Não implementado | No g/L or mL/L normalization for dosages |
| 3.3 | Concluído | `convertConcentrationValue`, tests in `fertilizer-composition.test.ts` |
| 3.4 | Parcialmente concluído | Tolerance in composition tests; presentation formatting only where implemented |
| 3.5–3.8 | Não implementado | Snapshot lifecycle |
| 3.9 | Concluído | `delete*UseCase` + `hasReferences` (composição, preço, dosagem, snapshot, tabela; nutrientes em snapshot); sem exclusão em cascata de composição/preço |
| 3.10 | Parcialmente concluído | UUID + uniqueness in domain/IDB indexes; **no** import-time validator |
| 3.11 | Parcialmente concluído | Archived nutrient → new composition blocked; archived fertilizer → new row **not** blocked; valid composition required for new dosage **not** enforced |

---

## Section 4 — Persistence contracts

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 4.1 | Parcialmente concluído | Repositories for nutrients, fertilizers, compositions, nutrition tables/rows — **not** for prices, programs, snapshots |
| 4.2 | Concluído | `infrastructure/persistence/in-memory/*` |

---

## Section 5 — IndexedDB

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 5.1 | Parcialmente concluído | Five stores; migrations v1→v2; **not** nine-collection spec mirror |
| 5.2 | Parcialmente concluído | Adapters for implemented stores; tests in `indexeddb-*` |
| 5.3 | Não implementado | No export serializer |

---

## Section 6 — Backup and import

| Task | State |
| --- | --- |
| 6.1–6.6 | Não implementado |

---

## Section 7 — Automated tests

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 7.1 | Concluído | Domínio e casos de uso: nutrientes/seed, fertilizantes, composição (g/L↔mg/L, tolerância), preços, snapshots, dosagens/programas, arquivamento, duplicação |
| 7.2 | Concluído | `backup-validation-scenarios`, import/export use cases, `indexeddb-local-backup-gateway` round-trip; UI de confirmação/cancelamento sem E2E automatizado |
| 7.3 | Concluído | Domain and use-case tests run without DOM/MUI; in-memory adapters swapped in tests |

---

## Section 8 — Publication

| Task | State | Evidence / gaps |
| --- | --- | --- |
| 8.1 | Não implementado | No `.github/workflows` deploy in repo |
| 8.2 | Não verificável | `preview`/`build` locally possible; no smoke on live GitHub Pages in repo |

---

## Requirements — `application-architecture/spec.md`

| Requirement | State | Notes |
| --- | --- | --- |
| Aplicação estática em camadas | Concluído | Vite SPA, no backend |
| Independência do domínio | Concluído | Verified by test layout |
| Persistência por adaptadores | Concluído | IndexedDB + in-memory |
| Publicação no GitHub Pages | Parcialmente concluído | `base` only; no deploy |
| English (cross-cutting) | Parcialmente concluído | UI + routes; legacy PT in some domain messages |
| Roteamento por hash | Concluído | `HashRouter` |
| Interface React com MUI | Concluído | |
| Tema centralizado MUI | Concluído | |
| Formulários, listas e responsividade | Concluído | Nutrients and fertilizers CRUD lists; backup cards |
| Acessibilidade e ícones MUI | Parcialmente concluído | Labels/roles on foundation screens; not audited for full WCAG AA |
| Apresentação sem regras de negócio | Concluído | Forms call use cases / APIs |
| Diretrizes transversais de UX | Concluído | Task 1.7 |

---

## Requirements — `local-data-and-backup/spec.md`

| Requirement | State | Notes |
| --- | --- | --- |
| Backup and import UI language | Não implementado | No flows |
| Persistência local | Concluído | IndexedDB + bootstrap |
| Envelope JSON (nine collections) | Não implementado | |
| Backup integral | Não implementado | |
| Inventário contrato JSON | Não implementado | |
| Identificadores no backup | Não implementado | |
| Validação integral antes da substituição | Não implementado | |
| Importação por substituição integral | Não implementado | |
| Restauração atômica | Não implementado | |

---

## Requirements — `domain-foundations/spec.md`

### Nutrients and identity (through “Alterações em nutriente não alteram snapshots”)

| Requirement | State |
| --- | --- |
| Domain values independent of UI language | Concluído |
| Identificadores UUID v4 | Concluído |
| Biblioteca independente de nutrientes | Concluído |
| Nutriente como elemento químico | Concluído |
| Modelo de dados Nutriente | Concluído |
| Seed normativo quinze nutrientes | Concluído |
| Nitrogênio único | Concluído |
| Seed sem formas de declaração | Concluído |
| Cadastro além do seed | Concluído (use case; UI create pending) |
| Categoria exclusiva | Concluído |
| Massa atômica pela referência | Concluído |
| Resolução massa atômica no cadastro | Concluído |
| Imutabilidade massa atômica após persistência | Concluído |
| Unicidade símbolo e nome | Concluído |
| Identidade e imutabilidade nutriente | Concluído |
| Alterações nutriente vs snapshots | Não verificável (no snapshots) |

### Fertilizer and composition

| Requirement | State |
| --- | --- |
| Modelo Fertilizante | Concluído |
| Unicidade e validação nome | Concluído |
| Densidade opcional coerente | Concluído |
| Unidades densidade | Concluído |
| Renomeação e snapshots históricos | Não verificável (no snapshots) |
| Fertilizante sem composição | Concluído |
| Identidade e datas fertilizante | Concluído |
| Modelo declaração composição | Concluído |
| Validação declaredValue | Concluído |
| Bases concentração | Concluído |
| Composição única por nutriente | Concluído |
| Forma química | Concluído |
| Declaração válida | Concluído |
| Conversão entre bases | Concluído |

### Programs, dosages, prices, snapshots

| Requirement | State |
| --- | --- |
| Modelo programa nutricional | Não implementado |
| Modelo semana | Não implementado |
| Modelo receita | Não implementado |
| Modelo dosagem | Não implementado (rows ≠ dosages) |
| Dosagem unidade e volume referência | Parcialmente concluído (row fields only) |
| Ordenação dosagens na receita | Parcialmente concluído (`sortOrder` on rows, no recipe) |
| Ordenação semanas no programa | Não implementado |
| Modelo preço fertilizante | Não implementado |
| currencyCode ISO 4217 | Não implementado |
| effectiveDate civil | Não implementado |
| Histórico de preços | Não implementado |
| Ausência de preço | Não implementado |
| Modelo snapshot dosagem | Não implementado |
| Imutabilidade snapshots | Não implementado |
| Edição dosagem sem troca snapshot | Não implementado |
| Substituição fertilizante na dosagem | Não implementado |
| Histórico snapshots órfãos | Não implementado |
| Exclusão dosagem e snapshots | Não implementado |
| Duplicação programa nutricional | Não implementado |

### Cross-cutting integrity and calculation

| Requirement | State |
| --- | --- |
| Exclusão com integridade referencial | Parcialmente concluído (no prices/snapshots) |
| Arquivamento e desarquivamento | Parcialmente concluído (dosage/composition gaps) |
| Cálculo fundamental por litro | Não implementado |
| Escopo motor neste change | Parcialmente concluído (composition conversions only) |
| Limites motor fora deste change | Concluído (not built) |
| Política valores numéricos | Parcialmente concluído |
| Precisão numérica | Parcialmente concluído |

---

## Architectural decision (2026-12-07)

**P1 is approved** as the definitive nutrition model. Downscope to `nutritionTables` was rejected. Normative updates: `design.md` §11, `domain-foundations/spec.md` (revision snapshots, `applicationCapture`, migration), `local-data-and-backup/spec.md`, `application-architecture/spec.md`. Audit trail: `openspec/audits/nutrition-model-decision.md` § “Decisão aprovada”.

IndexedDB migration and sunset for legacy `nutritionTables` / `nutritionTableRows` are complete through task 5.6 (schema v8 drops object stores; domain/use-case/repository code removed; migration-only persisted shapes under `migrations/`).

## Recommended next steps

1. Implement P1 domain, persistence, migration, backup, and UI per revised `tasks.md` (notably inverted task 3.6).
2. Use this file + `tasks.md` for `openspec-apply-change` scope and progress tracking.
3. Before archive: implement remaining requirements; run verify; sync specs when code matches.