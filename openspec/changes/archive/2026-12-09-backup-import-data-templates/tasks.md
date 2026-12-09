# Tasks: Import curated backup data templates

## 1. Repository data

- [x] 1.1 Add `data/general-hydroponics-feed-chart.json` (validated backup envelope).

## 2. Application layer

- [x] 2.1 Add import data template registry and `importDataTemplateRawUrl` helper.
- [x] 2.2 Add `fetchImportDataTemplateText` with English errors on failure.

## 3. Presentation

- [x] 3.1 Update `BackupPage`: template combobox, import action, shared preview flow, keep local file import.
- [x] 3.2 Loading/disabled states and accessible labels for new controls.

## 4. Tests

- [x] 4.1 Unit tests for registry URL and fetch error/success (mocked `fetch`).
- [x] 4.2 Component test for template selection enabling import action.