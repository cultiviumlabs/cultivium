# Proposal: Import curated backup data templates

## Why

New users and reference workflows need ready-made nutrition data (for example industry feed charts) without hunting for a compatible export file. Shipping curated JSON templates in the repository and offering them on the Backup page lowers onboarding friction while keeping the same validate-then-replace-or-merge safety model as local file import.

## What Changes

- Add repository `data/` with curated backup JSON files, starting with **General Hydroponics Feed Chart**.
- Register **import data templates** (extensible list: id, display name, remote URL under repo `data/` on GitHub).
- **Backup → Import** card: combobox to pick a template, action to load it, plus existing **Choose backup file** for local JSON.
- After a template loads and validates, show the same confirmation dialog (**Replace local data** / **Import new records only**).
- Fetch template JSON over HTTPS from the canonical GitHub `raw.githubusercontent.com` URL for `data/<file>` (not bundled in the SPA).

## Capabilities

### New Capabilities

<!-- none -->

### Modified Capabilities

- `local-data-and-backup`: Curated remote data templates as an additional import source alongside local files; extensible registry; same validation and import modes.

## Impact

- **Repository:** `data/general-hydroponics-feed-chart.json`.
- **Application:** Template registry and URL resolution for repo `data/` files.
- **Presentation:** `BackupPage` combobox, template import action, shared preview/confirm flow.
- **Tests:** Registry URL helper; UI test for template selection wiring (mock fetch); optional fetch error handling.