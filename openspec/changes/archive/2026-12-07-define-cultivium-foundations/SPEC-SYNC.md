# Spec sync record (2026-12-07)

Delta requirements from this change were merged manually into main specs:

| Capability | Main spec |
| --- | --- |
| `domain-foundations` | `openspec/specs/domain-foundations/spec.md` (includes nutrition-program-editor requirements) |
| `application-architecture` | `openspec/specs/application-architecture/spec.md` |
| `local-data-and-backup` | `openspec/specs/local-data-and-backup/spec.md` |

`.openspec.yaml` sets `skip_specs: true` so `openspec archive` does not re-apply ADDED deltas that already exist in main (avoids merge conflict on `Modelo de dados do programa nutricional` and duplicate capability merges).

Historical delta text remains in git history prior to sync, or in `proposal.md` / `design.md` / `verification-report.md`.