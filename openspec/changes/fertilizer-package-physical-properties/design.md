# Design: Fertilizer package physical properties

## Context

See `proposal.md`. Today’s code already has `physicalState` (`SOLID` | `LIQUID`) and derives planning `quantityUnit` from it (`G` vs `ML`), but normative specs still describe optional `densityValue` + `densityUnit` (`KG_PER_L` | `G_PER_ML`) as the liquid/solid discriminator. The domain stores a **fictitious** density of 1 g/L for all solids and defaults liquids to 1 g/L when unset. Registration collects **Density (g/L)** for liquids. Snapshots copy `densityValue` / `densityUnit`. `resolveDensityGramsPerLiter` treats stored units as kg/L or g/mL (×1000 to g/L) and does not handle `G_PER_L` storage correctly without the IndexedDB adapter normalizing UI values to `G_PER_L`. The nutrient delivery module (`compute-recipe-nutrient-delivery.ts`) is the single calculator used when persisting `nutrientDeliveries` and when the week summary panel previews drafts.

The simplified fertilizer form today forces `PERCENT_MASS_VOLUME` in `new-fertilizer-form-model.ts`. **Product decision (confirmed):** the registration UI shows a single **%** per nutrient with **no** choice between m/v and m/m. The domain derives interpretation from `physicalState` only (see D10). Advanced composition editing may still allow other concentration bases when explicitly selected in that editor; the default registration path does not.

## Goals / Non-Goals

**Goals:**

- Persist package physics on the fertilizer and on dosage snapshots.
- Compute liquid density only from `netWeightGrams` and liquid `packageQuantityValue` (mL).
- Refactor delivery and concentration conversion to one derived-density path; no double conversion.
- Migrate legacy data with explicit “needs registration update” state; never invent package size from density alone.
- Meet numeric acceptance examples with IEEE-754 intermediates and presentation-only rounding.
- Keep P₂O₅ / K₂O stoichiometry unchanged.

**Non-Goals:**

- Changing fertilizer **price** package fields (`fertilizerPrices.packageContent`)—separate concern unless future work aligns them.
- Converting program doses across unit systems beyond existing `G` / `ML` planning units.
- Resolving all historical snapshots without user input when package data was never captured.

## Decisions

### D1 — Persisted fields (fertilizer and backup)

| Field | Type | Rules |
|-------|------|--------|
| `physicalState` | `SOLID` \| `LIQUID` | Required |
| `packageQuantityValue` | number | Finite, > 0; mL if liquid, g if solid |
| `packageQuantityUnit` | `ML` \| `G` | Required; must match state |
| `netWeightGrams` | number | Finite, > 0; equals `packageQuantityValue` when solid |

Remove `densityValue` and `densityUnit` from persisted fertilizer and from backup root `fertilizers[]`.

**Rationale:** Avoid inconsistent derived density on disk. **Alternative rejected:** keep optional density for liquids—reintroduces dual source of truth.

### D2 — Derived density (liquids only, in memory)

```text
densityGramsPerLiter = (netWeightGrams / packageQuantityValue) * 1000
```

Valid only when `physicalState === LIQUID` and both inputs pass validation. For solids, `resolveDensityGramsPerLiter` returns `undefined` (never 1 g/L).

### D3 — Snapshot capture

Each `dosageSnapshots` record MUST include:

- `physicalState`, `packageQuantityValue`, `packageQuantityUnit`, `netWeightGrams` copied from the fertilizer at capture time.
- MUST NOT persist a separate editable density pair.

Historical delivery recomputation uses **snapshot** package physics (same rule as composition entries today).

**Rationale:** Immutable audit trail when user later edits the catalog.

### D4 — Nutrient mass formulas (delivery engine)

Shared primitive: `mgNutrientPerGramProduct` from normalized composition:

| `normalizedBase` | mg element per g product |
|------------------|---------------------------|
| `PERCENT_MASS_MASS` | `normalizedValue / 100 * 1000` |
| `PERCENT_MASS_VOLUME` | requires product density; `normalizedValue / 100 * densityGramsPerLiter` (mg per L product ÷ 1000) → mg/g product |
| `G_PER_L` | `normalizedValue * 1000` per L product → per g: ÷ densityGramsPerLiter |
| `MG_PER_L` | `normalizedValue / densityGramsPerLiter` mg/g product |

For a **program recipe** with reference volume `V` L and dosage quantity `q` with unit `U`:

1. Compute **grams of product applied to the batch**:  
   - `U === G`: `productGrams = q` (quantity is already batch amount in spreadsheet model—verify against `normalizeDosageQuantityPerLiter` usage).  
   - `U === ML`: `productGrams = q * densityGramsPerLiter / 1000` when density defined.

Current implementation normalizes to “per liter of solution” first, then multiplies by `V`; refactor MUST preserve external results but switch density input to D2/D3.

**Normative liquid example (package-level check):**

- 1070 g net, 946 mL, 2 % m/m N → `nitrogenGrams = 1070 * 0.02 = 21.4 g` → `21400 mg` per package; `22.62156 mg/mL`; 10 mL → `226.2156 mg` N (display ≈ 226.22).

**Normative solid example:**

- 1000 g, 2 % m/m N → `20 mg N / g product`; 5 g dose → `100 mg N`.

### D5 — Valid composition × state × dose combinations

| Composition base | Solid + dose g | Liquid + dose mL |
|------------------|----------------|------------------|
| % m/m | OK (no density) | OK (needs derived density) |
| % m/v | N/A (no volume of product) | OK if density known for mass of product |
| g/L, mg/L | Needs mass from dose g | Needs density to convert mL→g product |

Solids: MUST NOT treat dose grams as milliliters. Liquids: MUST NOT assume density 1.

### D6 — Registration UI

- Solid: editing `packageQuantityValue` (g) immediately mirrors `netWeightGrams`; net weight field disabled.
- Liquid: both package mL and net weight g editable; show read-only “Derived density (g/L)” from D2 when valid.
- Switching `physicalState`: clear incompatible units; do not auto-convert numeric values (user confirmation if both sides had data).

### D7 — Migration (`physicalPropertiesStatus`)

Add optional fertilizer field `physicalPropertiesStatus`:

- `COMPLETE` — all package fields valid.
- `NEEDS_REGISTRATION` — legacy or incomplete; calculations requiring package physics return unavailable; UI prompts edit.

Rules:

| Legacy record | Action |
|---------------|--------|
| Has `densityValue`+`densityUnit` only | `NEEDS_REGISTRATION`; keep old density in migration audit log only, not in new fields |
| Inferred liquid via density | same |
| Solid with fictional 1 g/L | `NEEDS_REGISTRATION` |
| Already has new fields | `COMPLETE` |

IndexedDB upgrade runs transaction; shows English report listing fertilizers to update. Import of old backup format MAY run one-time upgrade path if version detected.

### D8 — Consolidate density unit enums

Drop persisted `KG_PER_L` / `G_PER_ML` / `G_PER_L` on fertilizer. Internal canonical density is always **grams per liter** as a derived number. Concentration conversion API accepts `FertilizerPhysicalInput` `{ physicalState, packageQuantityValue, packageQuantityUnit, netWeightGrams }` instead of density pair.

### D9 — Single calculator

Extend `compute-recipe-nutrient-delivery.ts` (and helpers); delete duplicate logic if any appears in presentation. Week summary draft preview continues to call the same domain entry points.

### D10 — Percentual único no cadastro (sem seletor m/v vs m/m)

When the user enters a **percent** in the standard fertilizer nutrient grid (not the advanced composition editor), the system MUST derive `concentrationBase` from `physicalState`:

| `physicalState` | `concentrationBase` at save | Densidade no cálculo |
|-----------------|----------------------------|----------------------|
| `SOLID` | `PERCENT_MASS_MASS` | **None** for nutrient math in grams; 1 g dosed = 1 g product (mass identity). MUST NOT persist `densityValue` 1 g/L on the fertilizer. |
| `LIQUID` | `PERCENT_MASS_MASS` | **Derived** from `packageQuantityValue` (mL) and `netWeightGrams` only when converting **mL dose → product mass** or mass/volume concentration; matches normative 2 % m/m liquid example. |

**“Sólidos densidade é 1”** means **1 gram of product equals 1 gram of mass** for dosage (`quantityUnit` `G`), not that the product has liter density 1 g/L stored on the record and not that solid doses are treated as milliliters.

Liquids: density is **never** user-entered; it is always `netWeightGrams / packageQuantityMl * 1000` g/L when package fields are complete.

### D11 — Cadastro completo obrigatório ao salvar

Create and update of a fertilizer MUST require `physicalPropertiesStatus` `COMPLETE` with valid package fields. The system MUST NOT persist a new or edited fertilizer with incomplete package physics. Legacy rows may load as `NEEDS_REGISTRATION` after schema migration until the user saves a **complete** record (save rejected until fields are filled).

**Rationale:** User confirmed “exigir completa”. `NEEDS_REGISTRATION` remains a **migration/load** state only, not an acceptable outcome of a successful save.

## Risks / Trade-offs

- **[Risk] Week-nutrient-summary change not archived** — `recipe-nutrient-delivery` delta may overlap. → Merge ADDED requirements on archive order; this change MODIFIES delivery to use package physics.
- **[Risk] Users with only density filled** — blocked calculations until registration updated. → Visible `NEEDS_REGISTRATION` banner on fertilizer and unavailable nutrients in grid.
- **[Risk] Spreadsheet dose semantics** — engine assumes current `normalizeDosageQuantityPerLiter` contract. → Regression tests on existing mg/L and g/L composition cases before/after refactor.
- **[Risk] Backup import from external tools** — BREAKING field names. → Document in release notes; reject invalid envelopes with clear errors.

## Migration Plan

1. Ship domain types + validation behind schema version N+1.
2. Migration transform: map records, set `NEEDS_REGISTRATION` where package cannot be derived.
3. Deploy UI with new fields; block save on incomplete unless legacy status allows view-only.
4. User edits fertilizers; status → `COMPLETE`.
5. Optional follow-up: remove migration-only audit storage.

Rollback: keep previous DB version backup; downgrade not supported without restore from export.

## Resolved decisions

1. **Percentual:** Single % field; base implied by `physicalState` (`PERCENT_MASS_MASS` for both solid and liquid in default UI); liquid uses mL + net weight only for **derived** density; solid uses mass identity without stored density (see D10).
2. **Save:** Package physics MUST be complete on every successful save (D11).
3. **Archive order:** TBD — recommend archiving `week-nutrient-summary-panel` first so `recipe-nutrient-delivery` exists in main specs before this change archives; safe to implement in either order if merge conflicts are resolved manually.

## Open Questions

4. **Fertilizer price package vs product package:** See `proposal.md` / explanation in implementation review — optional follow-up to link or copy package size between **price history** (`fertilizerPrices.packageContent`, e.g. “paid R$50 for 1 L”) and **product package** (`packageQuantityValue`, e.g. “946 mL on the label”). Not required for this change.