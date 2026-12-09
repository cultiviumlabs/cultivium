# Design: Import curated backup data templates

## Context

Backup import today: local file → `validateBackupText` → merge preview → `ConfirmActionDialog` (replace vs merge). See `backup-import-preserve-existing`. Templates reuse that pipeline; only the envelope source differs.

## Registry

- Module `src/application/local-backup/import-data-templates.ts`.
- `ImportDataTemplate`: `id`, `label`, `dataFileName` (file under repo `data/`).
- `IMPORT_DATA_TEMPLATES`: readonly array; add entries to expose new templates in UI.
- `importDataTemplateRawUrl(template)`: `https://raw.githubusercontent.com/cultiviumlabs/cultivium/main/data/${dataFileName}` (branch `main`, aligned with CI deploy).

## Fetch

- `fetchImportDataTemplateText(template)`: `fetch(url)`, non-OK → `ApplicationError` with English message; returns response text.
- No caching required in v1; large file (~5 MB) acceptable as one-time download per import attempt.

## Presentation (`BackupPage`)

- Import card order: short intro → `FormControl` + `Select` listing templates (empty placeholder) → **Import selected data** (disabled when no selection or while busy) → **Choose backup file** (unchanged).
- Template import and file import share `prepareImportFromText(text)` for validate + preview + dialog.
- Dialog title mentions template label when source is a template; actions unchanged.
- Loading states: disable combobox/buttons; show progress on the active action.

## Repository data

- `data/general-hydroponics-feed-chart.json`: validated Cultivium backup envelope committed to git (not copied into `public/` or Vite bundle).

## Extensibility

- New template: add JSON under `data/`, append registry entry — no UI code change beyond the shared list.

## Out of scope

- Version pinning per template, offline bundling, automatic updates, template authoring UI.