# Direction C evidence and decision note

**Date:** 2026-08-04  
**Status:** draft; specification approval required

## Evidence inspected

- `docs/specs/2026-08-03-evidence-first-autoblogging.md`: approved local-only architecture, raw ledger, derived compaction, bounded memory, manual review, and explicit exclusions.
- `docs/specs/2026-08-03-evidence-first-autoblogging-plan.md`: packet dependencies, required migration/observability/skill work, and verification gates.
- `docs/specs/2026-08-03-evidence-first-autoblogging-evidence.md`: repository facts, assumptions, and prior self-review.
- `C:\Users\egistr\.agents\skills\technical-blogging\SKILL.md` and references: the bundled package currently contains the named references, including evidence, writing, and review references; the original plan's seven-reference list was incomplete.
- Reviewer findings supplied by the user: missing bundled references, missing draft boundary note, weak raw provenance, incomplete observability, silent memory errors, and non-idempotent compaction.

## Decisions made

1. Use an explicit operation manifest and six terminal result states: `drafted`, `ledger-only`, `rejected`, `guarded-rejection`, `partial-failure`, and `failure`.
2. Require stable `operationId`, deterministic `sourceId`, immutable `recordId`, artifact IDs, hashes, and typed lineage across all persisted artifacts.
3. Treat a requested memory persistence error as `partial-failure`, not a warning or silent success.
4. Make compaction deterministic and idempotent by stable view identity, sorted source IDs, content hashes, canonical serialization, and unchanged detection.
5. Require draft frontmatter to state `needs-human-review`, `not-authorized`, and `manualReviewRequired`.
6. Expand the skill/reference package contract to include all currently bundled references and require existence/link consistency, without claiming installation.
7. Preserve legacy artifacts conservatively through body-preserving compatibility manifests and explicit migration warnings.

## Constraints and stop conditions

No code, global skill, source, package, network, publishing, shell, or direct skill invocation changes were made. Implementation must stop if it cannot preserve raw evidence, contain writes, redact before persistence, expose subsystem failures, or maintain the manual publication boundary.

## Approval dependency

The new specification is reviewable but not approved. User approval is required before replanning or implementation.
