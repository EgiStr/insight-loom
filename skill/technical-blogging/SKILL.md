---
name: technical-blogging
description: Use when turning completed technical work into safe, local, evidence-backed blog drafts.
---

# Technical Blogging

Use local ledger evidence as the source of truth. Drafts are opt-in, bounded, redacted, and never published automatically.

## References

- `phase-brief.md`: phase boundaries and acceptance gates.
- `base-contract.md`: local-only safety contract.
- `draft-template.md`: evidence-backed draft structure.
- `ledger-reference.md`: append-only ledger and immutable linkage events.
- `compaction-reference.md`: derived views and atomic containment rules.
- `content-memory-reference.md`: bounded, project-local memory.
- `evidence-reference.md`: evidence normalization and provenance.
- `writing-reference.md`: technical writing guidance.
- `review-reference.md`: independent quality and safety review.

## Lifecycle

Every accepted event produces one terminal result: `drafted`, `ledger-only`, `rejected`, `guarded-rejection`, `partial-failure`, or `failure`. Operation manifests under `docs/blog/.ledger/operations/` link the result to redacted source and derived artifacts. Drafts always carry `needs-human-review`, `manualReviewRequired`, and `not-authorized` publication metadata.

## Safety

Never publish, invoke arbitrary commands, access credentials, or write outside the active worktree. Redact secrets before persistence. Treat ledger files as immutable and reject malformed, symlinked, non-regular, or fingerprint-mismatched entries. Migration is opt-in and rollback disables new writes while preserving existing artifacts.
