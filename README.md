<p align="center">
  <img src="public/brand/logo-hero.png" alt="Cultivium Labs" width="420" />
</p>

<h1 align="center">Cultivium</h1>

<p align="center">
  <a href="https://github.com/cultiviumlabs/cultivium/actions/workflows/ci.yml"><img src="https://github.com/cultiviumlabs/cultivium/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/cultiviumlabs/cultivium/actions/workflows/deploy-github-pages.yml"><img src="https://github.com/cultiviumlabs/cultivium/actions/workflows/deploy-github-pages.yml/badge.svg" alt="Deploy GitHub Pages" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPLv3-blue.svg" alt="License: GPL v3" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/node-%3E%3D22-brightgreen" alt="Node" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-blue" alt="TypeScript" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61dafb" alt="React" /></a>
</p>

**Cultivium** is an open-source web application for planning plant nutrition: maintain a nutrient library, register fertilizers with composition and pricing, build multi-week nutrition programs, and estimate nutrient delivery and costs from captured dosage snapshots.

The app runs entirely in the browser. Data stays on your device (IndexedDB). There is no backend, account, or cloud sync in the current release.

**Live demo (GitHub Pages):** [https://cultiviumlabs.github.io/cultivium/](https://cultiviumlabs.github.io/cultivium/)

> Canonical repository: [cultiviumlabs/cultivium](https://github.com/cultiviumlabs/cultivium). If the org or repo name changes, update badge URLs here and `repository` / `homepage` in `package.json`, plus `base` in `vite.config.ts`.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Data and backup](#data-and-backup)
- [Specifications](#specifications)
- [License](#license)

---

## Features

### Nutrient library

- Canonical **chemical elements** as nutrients (not fertilizer label compounds such as P₂O₅ or K₂O; those are modeled at composition time).
- Fields: name, symbol, category (macronutrient, micronutrient, beneficial), atomic mass, optional description.
- **Seed catalog** of fifteen normative nutrients on first run.
- List, create, edit, and **archive** nutrients with validation and UUID v4 identifiers.

### Fertilizers

- Product registration with physical state (solid or liquid), planning units (grams vs milliliters), and optional density.
- **Composition declarations** per nutrient: concentration basis, chemical form (for example P as P₂O₅), and stoichiometric normalization for calculations.
- **Package prices** with currency, package size, and effective date.
- Archive lifecycle shared with nutrients and programs.
- Derived density and eligibility rules for new dosages when data is incomplete.

### Nutrition programs

- Programs with metadata (name, description), ordered **weeks**, and one **recipe** per week.
- **Program detail** spreadsheet: fertilizer rows, week columns, in-place cell editing, keyboard navigation (Tab and arrows).
- Program-level **reference volume (L)** for interpreting per-cell amounts.
- Add or remove fertilizers and weeks with confirmations when data would be deleted.
- **Week nutrient summary**: delivered amounts per nutrient for the selected week.
- **Week cost summary** from dosage snapshots and captured prices.
- Duplicate programs; edit program metadata.

### Nutrition program wizard

- Multi-step flow: reference program, reference volume, candidate fertilizers, formulation algorithm, results.
- **Non-negative least squares (NNLS)** formulation (Lawson-Hanson) with configurable zero-dose threshold.
- Compare target vs fitted nutrients before creating a new program from wizard results.

### Local persistence and backup

- All user data in **IndexedDB** (per browser origin and profile).
- **Export** full database to a single JSON file (nine root collections, stable field contract).
- **Import** with full validation before atomic replace; English summaries and error messages.
- Optional repair path for backups missing fertilizer records where applicable.
- Legacy schema migration for older local databases.

### Shell and UX

- **Material UI** theme, responsive app shell with drawer navigation on small screens.
- **Hash-based routing** for GitHub Pages (direct links and refresh without server rewrites).
- English UI across screens, routes, and user-facing messages.
- WCAG-oriented patterns: labels, landmarks, keyboard use, confirmation dialogs for destructive actions.

---

## Tech stack

| Layer | Choice |
|--------|--------|
| UI | React 19, TypeScript, Material UI (`@mui/material`, `@mui/icons-material`) |
| Build | Vite 7 |
| Routing | React Router 7 (`HashRouter` for static hosting) |
| Persistence | IndexedDB via infrastructure adapters |
| Tests | Vitest, Testing Library (React), `fake-indexeddb` |
| Hosting | GitHub Pages (GitHub Actions) |

---

## Architecture

The codebase follows a **layered** structure so domain rules stay testable without React or the browser:

```
src/
  domain/           Entities, validations, unit conversions, formulation math
  application/      Use cases and ports (orchestration, no UI)
  infrastructure/   IndexedDB, GitHub Pages smoke helpers
  composition/      Wiring dependencies (app services)
  presentation/     Pages, MUI components, view models
```

- Domain and application layers do not import MUI or IndexedDB.
- Persistence is swappable (in-memory or fake IndexedDB in tests).
- OpenSpec specs under `openspec/specs/` describe domain, architecture, backup, and the program editor.

---

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) **22** or newer
- npm (bundled with Node)

### Install and run locally

```bash
git clone https://github.com/cultiviumlabs/cultivium.git
cd cultivium
npm ci
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Routes use hash paths (for example `http://localhost:5173/#/nutrients`).

### Production build preview

```bash
npm run build
npm run preview
```

The Vite `base` is set to `/cultivium/` for project-site GitHub Pages. For local preview at the site root only, temporarily set `base: "/"` in `vite.config.ts`.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Typecheck (`tsc --noEmit`) and production build to `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm test` | Run all Vitest tests once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:github-pages-smoke` | Assert built assets work under the GitHub Pages subpath |

---

## Testing

The suite includes **unit and integration tests** across domain, application, persistence, and presentation (including page-level tests with Testing Library).

```bash
npm test
```

On the last run in development: **72** test files, **478** tests, all passing.

Continuous integration runs the same pipeline on every push and pull request to `main`, and again before GitHub Pages deployment:

1. `npm ci`
2. `npm test`
3. `npm run build`
4. `npm run test:github-pages-smoke` (with `GITHUB_PAGES_SMOKE=1`)

Status badges at the top of this README link to the [CI](.github/workflows/ci.yml) and [Deploy GitHub Pages](.github/workflows/deploy-github-pages.yml) workflows.

---

## Deployment

Publishing is automated with [GitHub Actions](.github/workflows/deploy-github-pages.yml):

1. Enable **GitHub Pages** for the repository (source: **GitHub Actions**).
2. Push to `main` (or run the workflow manually).

The workflow tests, builds, uploads `dist/`, and deploys. The public URL follows  
`https://<github-user-or-org>.github.io/cultivium/` (for this repo: [cultiviumlabs.github.io/cultivium/](https://cultiviumlabs.github.io/cultivium/)).

---

## Data and backup

- Data is stored only in the browser **IndexedDB** database for this origin.
- Clearing site data or using another browser or profile starts with an empty store (unless you import a backup).
- Backup JSON root keys: `nutrients`, `fertilizers`, `fertilizerCompositions`, `fertilizerPrices`, `nutritionPrograms`, `weeks`, `recipes`, `dosages`, `dosageSnapshots`.
- Import **replaces** the entire local database after validation; there is no merge mode in the current version.

Use **Backup** in the app menu to export or import.

---

## Specifications

Product and architecture requirements are maintained in OpenSpec form:

| Spec | Topic |
|------|--------|
| `openspec/specs/domain-foundations/spec.md` | Entities, units, snapshots, lifecycle |
| `openspec/specs/application-architecture/spec.md` | Layers, MUI, GitHub Pages, English UI |
| `openspec/specs/local-data-and-backup/spec.md` | IndexedDB, JSON backup contract |
| `openspec/specs/nutrition-program-editor/spec.md` | Program spreadsheet and editor behavior |

---

## Contributing

Contributions are welcome. Please open an issue to discuss larger changes. Keep domain logic free of UI dependencies, match existing TypeScript and MUI patterns, and run `npm test` before submitting a pull request.

---

## License

Copyright (C) 2025 Cultivium contributors.

This project is **free software** licensed under the [GNU General Public License v3.0](LICENSE) (GPL-3.0-or-later). You may redistribute and modify it under the terms of that license.