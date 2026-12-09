# Proposal: UX-10 — Edit program metadata

## Why

Program name and description are collected at creation but shown as read-only on the detail screen. Users need to correct titles and notes without recreating the program.

## What Changes

- **Editor:** Explicit **Edit program** action near the program header opens a dialog to change name and description.
- **Application:** `updateProgramMetadata` use case updates only name and description on the existing program record.
- **Presentation:** Dialog with Save/Cancel, validation aligned with program creation, success and failure feedback.

## Out of Scope

- Nutrient targets, weekly data, dosages, reference volume semantics, duplication, archive/delete, unrelated UX findings.

## Capabilities

### Modified Capabilities

- `nutrition-program-editor`: Program metadata editing workflow and header actions.