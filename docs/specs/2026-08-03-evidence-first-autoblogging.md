# Evidence-first OpenCode autoblogging specification

**Date:** 2026-08-03  
**Status:** draft  
**Author:** analyst  
**Spec path:** docs/specs/2026-08-03-evidence-first-autoblogging.md

---

## Summary

This specification defines a conservative, evidence-first OpenCode plugin plus an accompanying global skill and project-local evidence architecture for transforming significant completed engineering work into reviewable Markdown drafts. The design preserves the existing safe local draft kernel, adds a structured evidence ledger under `docs/blog/.ledger/`, introduces explicit significance and quality gates, defines a bounded content-memory model, and intentionally stops before publishing or external distribution. The result should be reviewable by a human and implementation-ready for a later Pocketto planning pass.

---

## Context

### Current state

The existing project at `C:\Users\egistr\opencode-technical-blogging` already contains:

- a minimal OpenCode plugin skeleton (`src/plugin.ts`, `src/opencode-adapter.ts`, `src/index.ts`);
- a safe local draft kernel with redaction, path containment, atomic writes, fingerprint deduplication, recursion guarding, and `session.idle` drafting behavior;
- existing tests covering qualification, redaction, path safety, atomic writes, deduplication, recursion, and symlink rejection;
- a bundled starter skill file at `skill/technical-blogging/SKILL.md`.

### Problem / motivation

The pitch and approved decisions establish a richer evidence-first requirement set that the current implementation only partially satisfies:

- Drafting today is event-driven by idle sessions, but the system lacks a durable ledger for raw evidence, provenance, quality decisions, compaction state, and unresolved engineering notes.
- The qualification rule is present, but the quality gate is not fully specified as a decision framework about significance, not just signal density.
- Content memory is not yet modeled at all.
- There is no explicit compaction lifecycle or derivation rule distinguishing raw evidence from derived summaries.
- The existing skill is a brief helper; the approved decision requires a more complete global technical-blogging skill with phase/base reference files.

### Related areas

- `src/index.ts` contains the core kernel that must remain compatible with the new ledger/content-memory contracts.
- `src/opencode-adapter.ts` isolates the OpenCode adapter shape and must stay defensive about plugin API drift.
- `docs/blog/` is the existing draft output location.
- The planned new location `docs/blog/.ledger/` will hold raw evidence, derived views, decisions, and unresolved state records.
- The planned global skill structure under `~/.config/opencode/skills/technical-blogging/` is outside the project source tree and intentionally not created in this specification pass.

---

## Scope

### In scope

- Plugin event lifecycle design for `session.idle` and explicit auxiliary events/signals.
- Evidence ledger architecture under `docs/blog/.ledger/` and its relationship to draft Markdown.
- Structured compaction strategy that preserves exact paths, commands, errors, decisions, test outcomes, and unresolved state.
- Significance and quality gate definition and decision taxonomy.
- Bounded project-local content memory with redaction and evidence backing.
- Draft generation lifecycle and human review boundary.
- Global `technical-blogging` skill definition and required phase/base reference files.
- Compatibility and risk model for OpenCode plugin constraints.
- Acceptance criteria, BDD scenarios, failure/recovery, observability, migration, rollback, privacy/security, and schema invariants.

### Out of scope

- Any automatic publishing, syndication, or public-repository publication workflow.
- Any automatic skill or command invocation from the plugin.
- Implementation changes to source code, package metadata, global skills, or remote repositories.
- Any secret-bearing or credential-handling subsystem.
- Any assumption that the plugin can call OpenCode skills, commands, or internal typed APIs beyond the defensive event-hook shape documented today.

---

## Architecture constraints

- Layers this work may touch in later implementation: plugin entry, adapter, kernel, ledger writer, content-memory store, skill references.
- Layers this work must not touch: external publishing APIs, authentication stores, OpenCode internal runtime typings beyond the defensive adapter.
- Patterns that must be followed: path containment, atomic write, deterministic fingerprinting, secret redaction, human review boundary, evidence-before-narrative, derived-summary separation.
- Compatibility posture: assume the exact OpenCode plugin TypeScript typings may vary across releases; preserve adapter isolation.

---

## Actors

- **OpenCode host runtime**: fires events such as `session.idle` and provides the worktree context.
- **Plugin**: receives events defensively, filters by significance, writes draft Markdown, maintains the evidence ledger and bounded content memory, never publishes, and never directly invokes skills.
- **technical-blogging skill**: used by the human or a separate agent outside the plugin for enrichment, verification, editing, and manual review.
- **Human author**: approves publication decisions, edits drafts, and defines the final publishable output outside the plugin boundary.

---

## Inputs

- `session.idle` events and future auxiliary evidence payloads carrying at least `summary`, `changedFiles`, `tests`, `commands`, and `recursion` fields.
- `worktree` path supplied by the host or derived from `process.cwd()`.
- Project-local configuration values such as enablement, dry-run mode, and minimum signal thresholds.
- Existing files under `docs/blog/` and future ledger files under `docs/blog/.ledger/`.

## Outputs

- Markdown draft files under `docs/blog/*`.
- Evidence ledger files under `docs/blog/.ledger/evidence/`.
- Derived compacted views under `docs/blog/.ledger/views/`.
- Decision and unresolved-state records under `docs/blog/.ledger/decisions/` and `docs/blog/.ledger/unresolved/`.
- Content-memory artifacts under `docs/blog/.memory/`.
- Status code path: success, skip, or guarded rejection. No external side effects.

---

## Non-goals

1. Publishing automation.
2. Skill/command invocation from the plugin.
3. Network calls or remote storage.
4. Centralized multi-project evidence sharing beyond explicit opt-in export without secrets.
5. Automatic prose polish or editorial judgment beyond structured review scaffolds.

---

## Plugin event lifecycle

### 1. Event ingestion

The plugin should remain defensive. Unknown host fields are ignored. Only the event type and worktree are trusted minimally.

### 2. Payload normalization

The plugin extracts evidence from the payload with a normalized schema, preferring `event.session` if present, else `event` itself. The worktree defaults to `process.cwd()` if not supplied.

### 3. Recursion and duplicate guard

A draft must never be triggered by its own creation or by repeated identical evidence in the same process lifetime. The existing fingerprint-based guard remains the baseline invariant.

### 4. Significance gate

The event passes the significance/quality gate only if the work is meaningful enough to document. This is the explicit place where trivial edits, formatting-only changes, and low-signal work should be rejected.

### 5. Draft write or ledger update

If the event qualifies for drafting, the plugin produces a Markdown draft and appends a raw evidence record to the ledger. If the event qualifies for ledger-only capture but not drafting, only the ledger record is created.

### 6. Human review handoff

After a draft exists, the plugin does nothing further. Enrichment, verification, editorial work, and publishing remain human-driven and skill-assisted.

---

## Evidence ledger

### Purpose

The ledger is the durable source of truth for raw evidence and decision context. Drafts are useful artifacts, but they are not the canonical engineering record.

### Location

`docs/blog/.ledger/`

### Structure

```text
docs/blog/
  .ledger/
    evidence/
      {YYYY-MM-DDTHH-mm-ssZ}-{fingerprint}.md
    views/
      session-{id}-compacted.md
      rolling-digest.md
    decisions/
      {YYYY-MM-DDTHH-mm-ssZ}-{slug}.md
    unresolved/
      {id}.md
  draft-{fingerprint}.md
```

### Required ledger entry fields

A raw evidence record must contain:

- `id`
- `fingerprint`
- `timestamp`
- `worktree`
- `sessionId` (if present)
- `summary`
- `changedFiles`
- `commands`
- `tests`
- `errors`
- `decisions`
- `unresolved`
- `derivedFrom`
- `draftPath` (if drafted)
- `qualityGateStatus` (`draft` | `ledgerOnly` | `rejected`)
- `qualityReason`

### Why this matters

Without a ledger, compaction has no source material, quality decisions are invisible, and recovered sessions risk becoming narrative-driven instead of evidence-driven.

---

## Compaction strategy

### Core rule

Compaction is evidence-preserving and structure-preserving. Raw records are never edited into summaries. Derived views are separate files that reference raw evidence by fingerprint or path.

### Preserved artifacts

The compaction lifecycle must preserve:

- exact file paths
- exact commands run
- exact error text
- engineering decisions and alternatives rejected
- test outcomes
- unresolved issues and risks
- links to originating raw records

### Derived views

Derived views should include:

- session compacted view
- rolling digest per project over time
- optional per-topic compacted view if the evidence set grows large enough to warrant topic clustering

### Compaction triggers

Compaction should run:

- when a session closes or becomes stale;
- when raw evidence count crosses a configured threshold;
- when a draft references multiple evidence records;
- when a manual or scheduled maintenance pass is requested.

### Invariants

1. Every derived view must trace back to one or more raw records.
2. Raw evidence is append-only.
3. Summaries may be regenerated from raw evidence without data loss.
4. Unresolved state must survive compaction.

---

## Significance and quality gate

### Goal

The quality gate decides whether work is significant enough to document, not whether it is publishable.

### Classification rules

- **draft**: significant session or work segment warrants an auto-draft plus ledger entry.
- **ledgerOnly**: meaningful engineering context exists, but the session does not yet meet drafting thresholds; only the ledger record is retained.
- **rejected**: trivial, cosmetic, or low-signal work should be discarded at the gate.

### High-signal triggers

Work should normally qualify when one or more of the following are present:

- solved problems
- debugging sessions with confirmed root cause
- optimization work with measurable effect
- architecture or design decisions
- meaningful experiments or migrations
- significant test creation or verification changes
- repeated nontrivial commands or test suites that materially validate change

### Low-signal exclusions

The gate should usually reject:

- pure whitespace or formatting changes
- trivial renames without behavioral context
- repetitive low-value edits
- auto-generated or bot-only commits lacking engineering narrative
- edits to `docs/blog/` itself

### Existing compatibility

The current codebase uses a configurable `minSignals` threshold. The refined gate should support both numeric thresholds and rule-based exclusions so that a meaningful engineering decision can outweigh raw signal count.

---

## Bounded content memory

### Location

`docs/blog/.memory/`

### Default scope

Content memory is project-local by default. It must not leak secrets, credentials, private paths, or tokens.

### Allowed contents

The store should retain:

- durable audience context
- author voice notes
- reusable technical angles
- unresolved threads the author cares about
- post-structure preferences
- references to prior drafts the author wants to maintain continuity with

### Evidence requirement

Stored preferences and observations should be backed by ledger references or draft references when possible, not invented summaries.

### Cross-project sharing

Cross-project memory is explicitly opt-in and must be a copyable, redacted, project-safe export. It must never include secrets or internal-only paths that are not intended for reuse.

### Bounds

The content memory should have configurable maximums such as:

- maximum number of entries;
- maximum entry size;
- maximum age before review or archival;
- explicit exclusion rules for secrets, tokens, and oversized payloads.

---

## Draft generation

### Trigger rule

A draft is created only when the work passes the significance gate and satisfies any configured minimum evidence thresholds.

### Output shape

Each draft should include:

- YAML frontmatter with title, date, draft flag, autoblog flag, fingerprint, and evidence references
- redacted summary
- explicit sections the human can later enrich
- no publishing links and no automatic external actions

### Required invariants

- Drafts are local Markdown only.
- Drafts must be deduplicated by fingerprint.
- Drafts must be written atomically.
- Drafts must not be created from low-signal or trivial sessions.
- Drafts must never be considered publishable without human review.

### Manual review boundary

The plugin ends at draft creation. The skill and the human author handle enrichment, verification, tone shaping, and eventual publish decision outside the plugin boundary.

---

## technical-blogging skill structure

### Purpose

The skill exists to guide humans or other agents in turning evidence-backed drafts into well-reviewed technical writing. The plugin never uses this skill directly.

### Planned global location

`~/.config/opencode/skills/technical-blogging/`

This specification describes the planned artifact; it must not be treated as already installed.

### Files to plan

1. `SKILL.md`
2. `references/phase-brief.md`
3. `references/base-contract.md`
4. `references/draft-template.md`
5. `references/ledger-reference.md`
6. `references/compaction-reference.md`
7. `references/content-memory-reference.md`

### SKILL.md purpose

The main skill file should define:

- when to trigger;
- what the plugin already produced;
- what the human must verify;
- what publication is explicitly out of scope;
- which reference files to load for which task.

### Phase brief reference

`references/phase-brief.md` should define the enrichment/review lifecycle phases:

1. evidence verification
2. gap identification
3. narrative shaping
4. secret and path review
5. approval-ready state

### Base contract reference

`references/base-contract.md` should state the non-negotiable invariants:

- evidence before prose;
- no publishing automation;
- no secret retention;
- no direct plugin invocation from the skill;
- manual review boundary.

### Draft template reference

`references/draft-template.md` should provide a structured Markdown template with sections for:

- problem statement
- constraints
- implementation choices
- failed alternatives
- verification evidence
- residual uncertainty
- follow-up work

### Ledger reference

`references/ledger-reference.md` should explain:

- what ledger records are;
- how to read raw evidence vs derived views;
- how to cite fingerprints and evidence paths in the enriched post.

### Compaction reference

`references/compaction-reference.md` should explain:

- that summaries are derived views;
- which fields must survive compaction;
- how to recover context from raw records.

### Content-memory reference

`references/content-memory-reference.md` should explain:

- what preferences the author may persist;
- what must never be persisted;
- how to keep memory bounded and evidence-backed.

---

## Data schemas

### Normalized evidence payload

```json
{
  "id": "string",
  "fingerprint": "string",
  "timestamp": "ISO-8601",
  "worktree": "string",
  "sessionId": "string | null",
  "summary": "string",
  "changedFiles": ["string"],
  "commands": ["string"],
  "tests": ["string"],
  "errors": ["string"],
  "decisions": ["string"],
  "unresolved": ["string"],
  "recursion": false
}
```

### Raw ledger record

```json
{
  "id": "string",
  "fingerprint": "string",
  "timestamp": "ISO-8601",
  "worktree": "string",
  "sessionId": "string | null",
  "summary": "string",
  "changedFiles": ["string"],
  "commands": ["string"],
  "tests": ["string"],
  "errors": ["string"],
  "decisions": ["string"],
  "unresolved": ["string"],
  "qualityGateStatus": "draft | ledgerOnly | rejected",
  "qualityReason": "string",
  "draftPath": "string | null",
  "derivedFrom": ["string"]
}
```

### Draft frontmatter

```yaml
---
title: "string"
date: "ISO-8601"
draft: true
autoblogged: true
fingerprint: "string"
evidence:
  - ".ledger/evidence/{record}.md"
---
```

### Content-memory entry

```json
{
  "id": "string",
  "kind": "audience | voice | structure | unresolved | preference",
  "text": "string",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "backedBy": ["string"]
}
```

---

## Invariants

1. No external network calls are allowed from the plugin.
2. No automatic publishing is allowed.
3. No secrets, tokens, credentials, or bearer strings are written into drafts, ledger files, views, or memory.
4. Raw ledger records are append-only.
5. Derived views are explicitly labeled derived and must not replace raw records.
6. Drafts are deduplicated and written atomically.
7. Symlink escapes outside the worktree must be rejected.
8. Content memory is project-local by default.
9. Cross-project memory is opt-in and redacted.
10. The human must review enriched drafts before publication.
11. The skill must not be treated as already implemented or installed in this specification pass.

---

## Failure and recovery

### Host payload malformed or missing evidence fields

The plugin should treat the event as low-signal and skip drafting. A ledger record may still be stored if the event passes ledger-only thresholds.

### Write failure

If atomic write fails, the plugin should not leave partial drafts. The next qualified session may reattempt. Existing fingerprint deduplication prevents duplicates from reappearing after successful writes.

### Ledger write failure

Ledger failures should not block draft creation when both are warranted, provided both subsystems fail independently. If only one subsystem fails, the plugin should retain the successfully written artifact.

### Path containment violation

Any suspected path escape must abort the write and, where useful, record a rejected ledger entry for auditability.

### Recovery model

Recovery is always local and forward-moving. The author can rerun the plugin in a later session, regenerate derived views from raw records, or manually create missing ledger entries from existing drafts.

---

## Privacy and security

### Redaction

The existing redaction rules for keys, tokens, secrets, passwords, credentials, bearer values, and JSON secrets remain the baseline. This specification intentionally treats them as a floor, not a ceiling.

### What must never be stored

The system must never intentionally store:

- live credentials
- bearer tokens
- private API keys
- session secrets
- raw sensitive data with no redaction

### Path safety

Only paths rooted in the current worktree and not reachable through symlinks outside the worktree are writable.

### Skill/plugin boundary

The skill and the plugin must remain separate concerns. The plugin produces evidence and drafts. The skill guides humans and agents in enrichment and review.

---

## Compatibility and versioning

### OpenCode plugin API

Exact TypeScript typings may change. The adapter layer must remain the only place that touches the host registration shape.

### Backward compatibility

The first implementation should preserve current behavior for:

- enable/disable/dry-run configuration
- minimum-signal thresholds
- fingerprint-based deduplication
- atomic writes
- secret redaction
- draft creation under `docs/blog/`

### Migration

If the ledger format changes later, derived views may be regenerated from raw records as long as the raw schema remains stable.

### Versioning

A future release should adopt explicit semantic versioning and a changelog describing plugin, ledger, skill, and memory changes.

---

## Observability

The plugin should support safe local observability without leaking secrets:

- skip reason on rejected events
- ledger-only counts
- draft creation counts
- warning paths for containment checks
- optional debug output in dry-run mode

No remote telemetry is in scope.

---

## Migration and rollback

### Migration

If adopting the ledger on an existing project with prior drafts, the plugin or a migration helper may:

- scan existing `docs/blog/draft-*.md` files
- synthesize best-effort ledger entries from frontmatter and file content
- avoid rewriting history by creating only missing provenance records

### Rollback

If the ledger subsystem is disabled, the plugin may continue creating drafts in the original minimal mode. If the entire plugin is removed, no draft or memory artifacts are written, and existing files remain unchanged.

---

## Design decision

**Chosen option:** Evidence-first ledger-plus-draft architecture with manual review boundary.

**Summary:** The system treats raw engineering evidence as the source of truth and treats drafts and summaries as derived, reviewable artifacts. Publishing remains explicitly outside the plugin.

**Rejected options**

- Automatic publishing integration: rejected because the approved decision explicitly forbids it and because automatic publishing undermines the manual review boundary.
- Skill/command invocation from the plugin: rejected because current OpenCode documentation does not clearly support it and because mixing execution and drafting increases risk.
- Narrative-first drafting without a ledger: rejected because compaction and content memory lose provenance and recoverability.

**Key tradeoffs accepted**

- More storage and structure overhead for stronger provenance.
- Explicit human review instead of faster automation.
- Defensive compatibility instead of assuming stable internal typings.

---

## Open questions / assumptions

| Question                                                                 | Resolution                                                                      | Risk if wrong                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| What is the exact stable OpenCode plugin hook shape for future releases? | assumed: defensive adapter with unknown-field ignore remains correct            | minor compatibility work later                              |
| Should the ledger use one file per record or periodic batches?           | assumed: one file per record for reviewability and append safety                | may require batching later if filesystem pressure increases |
| Should content memory ever auto-age entries?                             | assumed: bounded but not auto-deleted without author review                     | memory may grow if authors do not curate                    |
| Is `docs/blog/.ledger/` the best long-term home?                         | assumed: yes, because it keeps evidence adjacent to drafts in the same worktree | may be revisited later without schema breakage              |

---

## Acceptance criteria

```
Rule: plugin lifecycle
  ✓ Given an OpenCode worktree, When a significant idle event arrives, Then a draft is created under docs/blog/ only when the significance gate passes.
  ✓ Given a trivial session, When the significance gate runs, Then no draft is created.
  ✓ Given duplicate evidence in the same process, When the plugin runs, Then the second event is skipped.
  ✓ Given a symlink escape attempt, When the plugin writes, Then the path is rejected.

Rule: evidence ledger
  ✓ Given a qualified event, When drafting occurs, Then a raw evidence record exists under docs/blog/.ledger/evidence/.
  ✓ Given an event that is meaningful but not draft-worthy, When the quality gate runs, Then a ledger-only record may still be stored.
  ✓ Given multiple raw records, When compaction runs, Then derived views reference raw records and do not overwrite them.

Rule: content memory
  ✓ Given project-local memory, When a preference is stored, Then it is bounded, redacted, and evidence-backed.
  ✓ Given cross-project memory, When export is requested, Then secrets are excluded and only explicitly opted-in data is shared.

Rule: manual review boundary
  ✓ Given a draft, When the plugin completes, Then no publishing, syndication, or public-repo publication occurs.
  ✓ Given the technical-blogging skill, When enrichment occurs, Then it is performed by a human or agent outside the plugin.

Rule: skill structure
  ✓ Given the planned global skill, When the implementation phase starts, Then SKILL.md and the required reference files exist with phase/brief, base contract, and template material.
```

---

## BDD scenarios

```gherkin
Scenario: significant idle session produces a draft and ledger record
  Given a worktree with OpenCode technical blogging enabled
  And a session with changed files, test outcomes, and a meaningful summary
  When session.idle fires
  Then a Markdown draft is created under docs/blog/
  And a raw evidence record is created under docs/blog/.ledger/evidence/
  And no publishing or external network call occurs

Scenario: trivial session is rejected by the quality gate
  Given a worktree with the plugin enabled
  And a session containing only formatting changes and no meaningful signals
  When session.idle fires
  Then no draft is created
  And the event may be recorded only if ledger-only thresholds are met

Scenario: duplicate session is deduplicated in-process
  Given a worktree with the plugin enabled
  And a qualified idle event has already been processed
  When the same evidence fingerprint arrives again in the same process
  Then the plugin skips drafting and ledger duplication

Scenario: symlink escape is blocked
  Given a worktree where docs/blog is a symlink outside the worktree
  When the plugin attempts to write
  Then a path containment violation is raised
  And no partial draft is left behind

Scenario: compaction preserves provenance
  Given multiple raw evidence records across a session
  When compaction creates a session compacted view
  Then the view explicitly marks itself as derived
  And it retains exact paths, commands, errors, decisions, and unresolved state
  And the raw records remain unchanged

Scenario: bounded content memory excludes secrets
  Given project-local content memory is enabled
  When an author saves preferences or observations
  Then secrets and credentials are not stored
  And the entry is redacted, bounded, and linked to evidence or drafts when possible

Scenario: manual enrichment follows the technical-blogging skill without plugin involvement
  Given a draft has been created
  When a human enriches the draft
  Then the technical-blogging skill guides verification and structure
  And the plugin performs no automatic publishing or editorial changes
```

---

## Implementation notes

- The specification preserves the current safe kernel and should be implemented as an additive change.
- The adapter layer must remain isolated so that OpenCode version drift does not force broad rewrites.
- Derived views should be clearly marked and never treated as raw source-of-truth material.
- The `technical-blogging` skill must be described in detail now but built later; it should not be mistaken for already loaded or installed.
- The first implementation pass should add ledger writing, quality-rule expansion, content-memory scaffolding, and skill reference documents without breaking existing tests or draft behavior.

---

## Rollback plan

- Disable the ledger subsystem if it causes instability.
- Disable content memory if it introduces unacceptable overhead.
- Revert to the current minimal draft-only mode by keeping the existing kernel untouched.
- If the plugin as a whole becomes unwanted, remove or unregister the plugin; existing drafts, ledger files, and memory files remain unchanged and inert.
