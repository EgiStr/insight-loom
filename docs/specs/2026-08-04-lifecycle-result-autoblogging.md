# Direction C: Explicit lifecycle/result model for evidence-first autoblogging

**Date:** 2026-08-04  
**Status:** draft — requires user approval before replanning or implementation  
**Author:** analyst  
**Supersedes/extends:** `docs/specs/2026-08-03-evidence-first-autoblogging.md`  
**Decision:** Direction C selected by user

## Summary

Direction C makes every ingestion run an explicit operation with a stable `operationId`, a result state, and durable lineage. The raw ledger remains the evidence source of truth; compaction views, memory entries, and drafts are derived artifacts that must point back to the same operation and source IDs. The lifecycle distinguishes successful drafting, ledger-only capture, rejection, guarded rejection, partial failure, and failure, including memory and compaction outcomes that cannot be silently ignored.

This is a specification only. It does not authorize implementation, skill installation, publishing, network access, shell execution, direct skill invocation, or changes outside the two artifacts named in this handoff.

## Context and evidence

The approved original specification preserves local-only drafting, `docs/blog/.ledger/`, raw evidence, bounded project memory, redaction, atomic writes, and manual review. The approved plan identifies additive ledger, compaction, memory, lifecycle, observability, migration, and skill-reference work. Existing reviewer findings require correction of: missing bundled skill references, absent draft-boundary metadata, weak raw provenance, incomplete observability, silent memory persistence errors, and non-idempotent compaction.

Observed compatibility constraints: the current kernel has `session.idle`, signal qualification, deterministic fingerprints, redaction, containment, atomic draft writes, recursion protection, and existing passing tests. The adapter must remain defensive because host typings are not a stable contract.

## Scope

### In scope

- An operation/result state machine and stable identifiers.
- Raw ledger, compacted view, memory, and draft lineage contracts.
- Publication-boundary metadata and explicit human-review state.
- Deterministic, idempotent compaction and recovery.
- Explicit memory failure semantics.
- Structured bounded local observability and event taxonomy.
- Compatibility migration for existing drafts and ledger artifacts.
- Complete technical-blogging skill/reference package contract.
- Security/privacy, invariants, acceptance criteria, BDD scenarios, and rollback.

### Out of scope

- Publishing, syndication, remote repositories, network calls, telemetry, credentials, or secret handling.
- Plugin-triggered shell, command, skill, or agent invocation.
- Automatic editorial approval or prose enrichment.
- Destructive rewriting, deletion, or replacement of raw evidence.
- Implementation changes in this specification phase.

## Architecture and boundaries

The plugin may normalize host events and write only contained project-local artifacts. It may not infer a publishable state. The human or separately invoked `technical-blogging` skill may enrich and review drafts, but cannot turn plugin output into an approved publication without an explicit human decision outside this system.

Canonical roots remain:

```text
docs/blog/
  .ledger/evidence/       # immutable raw records
  .ledger/views/          # replaceable derived views
  .ledger/operations/     # operation result manifests
  .ledger/observability/  # bounded local event records, optional
  .ledger/migrations/     # migration manifests and warnings
  .memory/                # bounded project-local entries
  draft-*.md              # local, never-approved-by-plugin drafts
```

## Lifecycle model

### Operation identity and source identity

- `operationId` is generated once at ingestion and is immutable for the run. It is a UUID-like opaque identifier; no timestamp or secret is embedded.
- `sourceId` identifies each normalized evidence source within the operation. It is deterministic from the redacted canonical source payload and source role, so retries identify the same source.
- `recordId` identifies the persisted raw ledger record and remains stable across retries.
- `artifactId` identifies each derived view, memory entry, draft, or operation manifest.
- `lineage` is an array of typed references: `{kind, id, path, operationId, sourceId}`. A derived artifact without at least one valid upstream reference is invalid.
- `fingerprint` remains the compatibility deduplication key, but is not a substitute for `operationId` or lineage.

### Result states

| State               | Meaning                                                                                          | Durable requirements                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `drafted`           | Evidence was accepted and a draft was atomically created or already existed idempotently.        | Raw record, operation manifest, draft metadata, lineage, and boundary metadata.                     |
| `ledger-only`       | Evidence was retained but did not meet draft criteria.                                           | Raw record and operation manifest; no draft.                                                        |
| `rejected`          | Input was safely classified as non-meaningful or duplicate without a persistence defect.         | Operation manifest with reason and bounded evidence summary; raw record only if policy permits.     |
| `guarded-rejection` | Safety, containment, redaction, malformed-input, recursion, or policy guard stopped processing.  | Operation manifest and safe diagnostic; never persist unsafe payload.                               |
| `partial-failure`   | One durable subsystem succeeded while another required subsystem failed, with recovery possible. | Manifest records each subsystem outcome, error class, retryability, and surviving artifact lineage. |
| `failure`           | The operation could not establish a trustworthy result or integrity could not be verified.       | Best-effort safe manifest only; no claim of draft/ledger success.                                   |

`drafted` does not mean approved, publishable, or complete. Every draft is `reviewState: "needs-human-review"` and `publicationState: "not-authorized"`.

### State transitions

```text
received -> normalized -> classified
classified -> drafted | ledger-only | rejected | guarded-rejection
classified -> writing -> drafted
writing -> partial-failure | failure
ledger-only -> compacted (derived maintenance only)
any non-terminal operation -> failure on integrity/unknown-state violation
partial-failure -> drafted | ledger-only | failure after retry/recovery
```

A retry creates a new `operationId` but reuses deterministic `sourceId`/`fingerprint`; it must reconcile rather than duplicate. Terminal manifests are immutable except for an append-only recovery event.

## Required schemas

### Operation manifest

```json
{
  "schemaVersion": "1.0",
  "artifactId": "op-...",
  "operationId": "op-...",
  "createdAt": "ISO-8601",
  "completedAt": "ISO-8601|null",
  "result": "drafted|ledger-only|rejected|guarded-rejection|partial-failure|failure",
  "reasonCode": "string",
  "retryable": true,
  "subsystems": {
    "normalize": "succeeded|failed|skipped",
    "ledger": "succeeded|failed|skipped",
    "compaction": "succeeded|failed|skipped|not-requested",
    "memory": "succeeded|failed|skipped|not-requested",
    "draft": "succeeded|failed|skipped|not-requested"
  },
  "lineage": [],
  "reviewState": "needs-human-review|not-applicable",
  "publicationState": "not-authorized",
  "error": { "class": "string", "message": "redacted", "safeContext": "string" }
}
```

### Raw evidence record

Raw records are append-only, redacted before persistence, canonicalized, and integrity checked. Required fields: `schemaVersion`, `recordId`, `operationId`, `sourceId`, `fingerprint`, `capturedAt`, `worktreeId` (non-sensitive stable project identifier, not an absolute private path), `sessionId|null`, `summary`, `changedFiles`, `commands`, `tests`, `errors`, `decisions`, `unresolved`, `qualityOutcome`, `qualityReason`, `redactionVersion`, `contentHash`, `lineage`, and `draftArtifactId|null`. Exact paths may be retained only when contained and policy-approved; otherwise retain a redacted/project-relative form.

Raw files must include `recordType: "raw-evidence"`, `derived: false`, and `immutable: true`. No view, draft, or memory write may mutate them.

### Derived compaction view

A view contains `recordType: "compaction-view"`, `derived: true`, `viewVersion`, deterministic `viewId`, `operationId` (or explicit `aggregationScope`), sorted `sourceRecordIds`, source content hashes, preserved exact evidence fields, unresolved items, generated-at metadata, and a deterministic `viewHash`. The same source set and version must produce byte-equivalent output. Regeneration replaces only that view atomically; it never edits or deletes sources.

### Memory entry

Memory entries require `entryId`, `operationId`, `sourceIds`, `backedBy`, `kind`, redacted bounded text, timestamps, `contentHash`, `memoryPolicyVersion`, and `persistenceStatus`. A failed memory write is an explicit subsystem failure; it is never reported as success merely because the draft or ledger succeeded.

### Draft frontmatter

```yaml
---
title: "..."
date: "ISO-8601"
draft: true
autoblogged: true
operationId: "op-..."
sourceIds: ["src-..."]
evidenceRecords: ["record-..."]
lineageVersion: "1.0"
reviewState: "needs-human-review"
publicationState: "not-authorized"
publishingOwner: "human-outside-plugin"
manualReviewRequired: true
---
```

The boundary metadata is mandatory even when a draft is regenerated. No frontmatter may contain a publish URL, publish command, authorization token, or claim of approval.

## Quality and failure semantics

Classification is deterministic and records a stable `reasonCode`. Meaningful but draft-insufficient input becomes `ledger-only`; trivial input becomes `rejected`; unsafe or malformed input becomes `guarded-rejection`. A failed ledger write prevents `drafted` from being claimed because provenance is mandatory. A failed draft write with a successful ledger yields `partial-failure`. A failed memory write yields `partial-failure` when memory was requested or required by policy, while the successful raw/draft artifacts remain usable and the manifest exposes retryability. Compaction failure does not invalidate an already drafted operation, but its maintenance operation is `partial-failure` and must be observable.

Unknown subsystem outcomes, unverifiable hashes, containment uncertainty, or inability to safely redact produce `failure` or `guarded-rejection`, never silent continuation.

## Deterministic/idempotent compaction

Compaction reads only valid raw records, sorts source IDs, normalizes line endings and serialization, and computes a deterministic view ID from `(viewVersion, aggregationScope, sorted source record IDs, source content hashes)`. If the existing view has the same view hash, it is a no-op. If inputs change, a new derived version is atomically written and the old view is retained as a superseded artifact or safely replaced only under the same view ID; raw evidence never changes. Missing, corrupt, or redaction-invalid sources are reported, not silently omitted. Re-running compaction with the same valid inputs must produce no additional semantic artifacts.

## Observability

Observability is local, bounded, redacted, and disabled from remote export. Events use a stable taxonomy:

`operation.received`, `operation.normalized`, `quality.classified`, `ledger.write.started|succeeded|failed`, `draft.write.started|succeeded|failed`, `memory.write.started|succeeded|failed`, `compaction.started|succeeded|unchanged|failed`, `guard.triggered`, `operation.completed`, `recovery.started|succeeded|failed`, `migration.started|completed|warning|failed`.

Each event includes event ID, timestamp, operation ID, result/subsystem, reason code, retryable flag, duration bucket, artifact IDs, counts, and redacted safe error class. It must not include raw summaries, secrets, absolute private paths, command arguments containing sensitive data, or unbounded payloads. Configurable retention is required (default bounded count and age); overflow drops oldest observability records and emits one bounded `observability.dropped` counter locally. No logging path may change the result state.

## Compatibility and migration

The implementation preserves existing enable/disable/dry-run, `minSignals`, fingerprint deduplication, redaction, containment, atomic draft writes, recursion guard, `docs/blog/` drafts, and the `.ledger/evidence/` location. Legacy records lacking IDs are not rewritten: migration creates a new manifest and best-effort immutable compatibility record with `schemaVersion: "legacy-compat"`, deterministic derived `sourceId`, `provenanceQuality: "legacy-inferred"`, and warnings. Existing drafts receive boundary metadata only through a separately authorized migration; migration must not silently change prose or mark them approved. Unreadable or ambiguous artifacts remain unmigrated and are listed in a migration report. Rollback can disable new lifecycle writes while leaving existing artifacts inert and intact.

## Security and privacy invariants

1. No network, publishing, shell, credential access, or direct skill/command invocation.
2. Redaction occurs before every persistence boundary, including errors and observability.
3. Writes are contained, regular-file checked, symlink-safe, and atomic.
4. Raw evidence is immutable and evidence-preserving.
5. Every derived artifact has valid lineage and content hashes.
6. Memory is project-local, bounded, redacted, and evidence-backed.
7. Cross-project export is explicit, separately redacted, and never automatic.
8. A draft is always `needs-human-review` and `not-authorized`.
9. Failures and memory persistence errors are visible in manifests and observability.
10. Compaction is deterministic, idempotent, and non-destructive.

## BDD scenarios

```gherkin
Scenario: qualified operation drafts with complete lineage
  Given a significant redacted session with sourceId src-1
  When ingestion completes
  Then the result is drafted
  And the raw record, manifest, and draft share operationId and sourceId
  And the draft says needs-human-review and not-authorized

Scenario: memory persistence failure is explicit
  Given ledger and draft writes succeed
  And the requested memory write fails
  When the operation completes
  Then the result is partial-failure
  And the manifest records memory=failed and retryable=true
  And no success event for memory is emitted

Scenario: compaction is idempotent
  Given valid raw records with stable content hashes
  When the same compaction runs twice
  Then the second run reports unchanged
  And raw records are byte-identical
  And no duplicate view is created

Scenario: unsafe input is guarded
  Given a path escape or unredactable secret
  When persistence is attempted
  Then the result is guarded-rejection
  And no unsafe payload is persisted

Scenario: draft write fails after ledger success
  Given the raw record is durable
  And the atomic draft write fails
  When the operation completes
  Then the result is partial-failure
  And the ledger remains usable for a retry
  And no partial draft remains

Scenario: legacy migration is conservative
  Given an old draft without operationId
  When migration runs
  Then it creates a legacy-compat manifest with warnings
  And it does not rewrite the draft body or claim publication approval
```

## Acceptance criteria

- Every operation ends in exactly one explicit result state and has a durable manifest or a bounded safe failure record.
- `operationId`, deterministic `sourceId`, and lineage connect raw records, views, memory entries, and drafts.
- Draft frontmatter contains mandatory review/publication boundary metadata.
- Ledger failure, draft failure, compaction failure, and memory failure have distinct observable subsystem outcomes; none is silent.
- Compaction output is deterministic and idempotent under identical inputs and never mutates raw evidence.
- Migration handles current artifacts conservatively with warnings and no destructive rewrite.
- The bundled skill package contract names and validates `SKILL.md` plus `phase-brief.md`, `base-contract.md`, `draft-template.md`, `ledger-reference.md`, `compaction-reference.md`, `content-memory-reference.md`, `evidence-reference.md`, `writing-reference.md`, and `review-reference.md`; each reference must exist, be linked, and state its boundary relevant to its subject. The package is not considered installed by this spec.
- Existing compatibility behaviors and all prior safety constraints remain acceptance requirements.
- No implementation or replan begins until the user explicitly approves this specification.

## Design decision and unresolved choices

**Chosen:** explicit operation manifest plus immutable raw records and deterministic derived artifacts. This makes degraded success inspectable without sacrificing the local-only model.

Rejected: boolean success plus logs — cannot distinguish missing memory or draft provenance. Rejected: mutating raw records with status updates — violates evidence preservation. Rejected: compaction by append-only summaries without stable view identity — permits duplicates.

| Decision requiring user choice  | Default proposed                 | Consequence if changed                                     |
| ------------------------------- | -------------------------------- | ---------------------------------------------------------- |
| Operation ID format             | opaque UUID-like string          | only validation/storage contract changes                   |
| Legacy draft metadata migration | opt-in, body-preserving          | existing drafts may remain legacy until approved migration |
| Observability retention         | bounded count + age, local files | exact defaults may affect disk usage, not semantics        |
| Memory failure result           | partial-failure when requested   | making it warning-only would weaken durability guarantees  |

No other HIGH acceptance ambiguity is intentionally hidden. The default proposals above require confirmation during specification approval.

## Approval gate

User approval of this document is required before updating the implementation plan, creating task packets, modifying source, modifying the bundled/global skill, or running implementation work. A later review must independently verify the resulting implementation against this contract.

## Rollback strategy

Disable lifecycle/ledger/memory writes via configuration and retain the existing minimal draft-only behavior. Preserve all existing artifacts. If a new schema is found unsafe, stop new writes, retain manifests and warnings, and read only known-valid legacy/raw records. Regenerate views from raw records after correction; never repair by editing raw evidence. Any release or publication remains a separate explicit approval gate.
