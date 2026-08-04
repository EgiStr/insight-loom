# Operational Contract

## Local layout

- Raw evidence: `docs/blog/.ledger/evidence/<fingerprint>.md` (immutable, append-only).
- Operation manifests: `docs/blog/.ledger/operations/<operationId>.json`.
- Drafts: `docs/blog/draft-<fingerprint>.md`.
- Derived views: `docs/blog/.ledger/views/`; linkage events: `docs/blog/.ledger/events/`.
- Optional memory: `docs/blog/.ledger/memory.json`.
- Rollback marker: `docs/blog/.ledger/lifecycle-disabled`.

## Results and lifecycle

Events normalize and classify before persistence. Each operation ends in exactly one result: `drafted`, `ledger-only`, `rejected`, `guarded-rejection`, `partial-failure`, or `failure`. Manifests record reason, subsystem status, operation/source/artifact lineage, `needs-human-review`, and `not-authorized` publication state.

## Defaults and compatibility

Drafting is disabled unless `OPENCODE_TECH_BLOG_ENABLED=1`; dry-run is `OPENCODE_TECH_BLOG_DRY_RUN=1`; `OPENCODE_TECH_BLOG_MIN_SIGNALS` defaults to `2`. Observability is local, redacted, and bounded by count and 30-day age. Host payloads are treated as untrusted and unknown fields are ignored. Missing or malformed fields are normalized safely; worktree falls back to the process directory.

## Migration and rollback

Legacy migration is an explicit opt-in API and preserves body content while marking inferred provenance. It is idempotent and does not claim approval or publication. Rollback creates the disable marker, prevents new lifecycle writes, and preserves existing artifacts for inspection or later regeneration. It does not rewrite raw evidence.

## Explicit exclusions

This package does not publish, make network requests, read credentials, invoke skills or shell commands, register undocumented host APIs, or write outside the active worktree. Installation, global configuration, release, and publication are outside this project packet.
