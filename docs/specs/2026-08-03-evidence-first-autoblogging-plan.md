# Evidence-first autoblogging implementation plan

**Date:** 2026-08-03  
**Status:** Awaiting user approval before development  
**Specification:** `docs/specs/2026-08-03-evidence-first-autoblogging.md`  
**Evidence:** `docs/specs/2026-08-03-evidence-first-autoblogging-evidence.md`

## Objective and constraints

Implement the approved local-only evidence-first autoblogging design without publishing, network calls, automatic skill/command invocation, or external repository integration. Preserve the existing safe kernel contracts: opt-in enablement, dry-run, signal compatibility, redaction, deterministic fingerprint deduplication, atomic writes, recursion protection, and symlink-aware containment.

Planned implementation scope is the project source/tests/docs plus the explicitly planned global skill at `C:\Users\egistr\.agents\skills\technical-blogging`. Global plugin/config integration is excluded because the specification does not authorize it. This document is planning-only; no source or global files are changed by this phase.

## Facts, assumptions, and decisions

- **Observed:** `src/index.ts` currently owns qualification, redaction, containment, fingerprinting, atomic draft writes, and the idle hook; `src/opencode-adapter.ts` isolates host shape; tests already cover core safety behavior.
- **Approved:** raw evidence is append-only under `docs/blog/.ledger/evidence/`; compacted views are derived; memory is project-local, bounded, redacted, and evidence-backed; cross-project export is explicit opt-in; human review is mandatory; publishing is out of scope.
- **Assumed for implementation:** one Markdown raw record per evidence fingerprint; deterministic schemas and pure helpers are preferred; ledger/memory failures are isolated from draft writes where safe; existing TypeScript/Node test commands remain the verification baseline.
- **Decision:** extend the kernel additively behind small modules and retain adapter isolation. No undocumented OpenCode APIs are introduced.

## Dependency graph and gates

```text
G0 approval of this plan
  -> P1 contracts/fixtures
  -> P2 ledger + integrity
  -> P3 compaction (P2)
  -> P4 quality/significance (P1)
  -> P5 redaction/privacy + memory (P1, P2)
  -> P6 draft lifecycle (P2,P4,P5)
  -> P7 adapter/event integration (P6)
  -> P8 project docs/config migration (P2,P5,P6)
  -> P9 global skill + references (independent after G0)
  -> P10 integration/regression tests (P2-P8; P9 pressure tests)
  -> G1 engineer self-verification
  -> G2 independent review/security/docs gates
  -> G3 user acceptance before any release/publishing decision
```

P1, P2, and P9 may run in parallel after approval when they touch disjoint files. P3 and P5 can proceed in parallel after P2 contracts exist. P6 must follow quality and privacy contracts. P7 follows the kernel lifecycle. P10 is sequential after implementation packets. No packet may publish, call a network, invoke a skill/command from the plugin, or modify global plugin/config integration.

## Task packets

| ID  | Outcome                                                      | Allowed files                                                                          | Depends on                 |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | -------------------------- |
| P1  | Stable normalized schemas and test fixtures                  | `src/types.ts` or equivalent existing source module; `test/fixtures/**` only if needed | G0                         |
| P2  | Append-only ledger writer/reader and integrity checks        | `src/ledger.ts`, `src/index.ts` integration, `test/ledger.test.ts`                     | P1                         |
| P3  | Evidence-preserving compaction and regeneration              | `src/compaction.ts`, `test/compaction.test.ts`                                         | P2                         |
| P4  | Rule-based significance/quality classification               | `src/quality.ts`, kernel integration, `test/quality.test.ts`                           | P1                         |
| P5  | Shared redaction/privacy and bounded project memory          | `src/privacy.ts`, `src/memory.ts`, tests                                               | P1,P2                      |
| P6  | Evidence-backed draft generation and review metadata         | `src/draft.ts`, kernel integration, tests                                              | P2,P4,P5                   |
| P7  | Defensive plugin event adapter                               | `src/opencode-adapter.ts`, `src/plugin.ts`, `test/plugin.test.ts`                      | P6                         |
| P8  | Project-local docs, migration, observability, rollback notes | `README.md`, `docs/**` (implementation docs only)                                      | P2,P5,P6                   |
| P9  | Global skill authoring and pressure-test                     | `C:\Users\egistr\.agents\skills\technical-blogging\SKILL.md`; listed `references/*`    | G0; writing-skills method  |
| P10 | Expanded integration/regression verification                 | `test/**`, no production behavior outside prior packets                                | P2-P8; P9 for skill checks |

### Packet contract

Every engineer handoff must return: changed files, behavior implemented, tests added/changed, exact verification commands and outputs, assumptions, known risks, rollback path, and any stop-condition hit. The engineer must not broaden scope without a new approved packet.

## Detailed packet requirements

### P1 — contracts and fixtures

- **Objective:** Define normalized payload, raw record, draft metadata, quality result, derived view, and memory entry contracts without relying on undocumented host typings.
- **Scope:** null/malformed handling, optional session ID, stable serialization, fixture builders.
- **Implementation notes:** keep schemas local and serializable; distinguish raw from derived records; make provenance fields explicit.
- **Tests:** valid/minimal/malformed payloads; deterministic serialization; missing optional fields.
- **Verify:** `npm run typecheck`; focused P1 tests.
- **Stop:** any contract requiring network, credentials, or direct skill invocation.

### P2 — ledger

- **Objective:** Write one redacted raw record per event under `.ledger/evidence`, atomically and append-only; support lookup by fingerprint and integrity validation.
- **Tests:** ledger creation, required fields, duplicate suppression, raw immutability, malformed record rejection, ledger write failure isolation, symlink escape and parent containment.
- **Verify:** `npm test -- test/ledger.test.ts`; `npm run typecheck`.
- **Stop:** overwriting raw records or allowing a path outside the worktree.

### P3 — compaction

- **Objective:** Generate clearly marked derived session/rolling views from raw records while preserving exact paths, commands, errors, decisions, tests, unresolved state, and source references.
- **Tests:** regeneration equality, raw files unchanged, provenance links, unresolved preservation, empty/missing record behavior.
- **Verify:** focused compaction tests plus full `npm test`.
- **Stop:** summary becoming the source of truth or dropping any required field.

### P4 — quality gate

- **Objective:** Return `draft`, `ledgerOnly`, or `rejected` using high-signal categories (solved problem, confirmed debugging, optimization, architecture, experiment/migration, significant verification) and low-signal exclusions.
- **Tests:** each high-signal classification; formatting-only, trivial rename, repetitive, bot-only, and blog-self-edit rejection; numeric `minSignals` backward compatibility; recursion rejection; reason stability.
- **Verify:** focused quality tests; existing qualification tests.
- **Stop:** treating signal count alone as sufficient when a rule-based exclusion applies.

### P5 — privacy and memory

- **Objective:** Apply redaction before ledger/view/draft/memory persistence and implement bounded project-local, evidence-backed memory with explicit redacted export only.
- **Tests:** secret/token/password/bearer/credential redaction in every artifact; max entry size/count/age policy; missing provenance handling; opt-in cross-project export; symlink safety.
- **Verify:** focused privacy/memory tests; full test suite.
- **Stop:** persisting raw credentials, private paths not approved for export, or unbounded payloads.

### P6 — draft lifecycle

- **Objective:** Produce atomic Markdown drafts only for quality `draft`, with frontmatter and evidence references, while preserving deduplication and manual review boundary.
- **Tests:** draft output/frontmatter/evidence refs, ledger linkage, low-signal no-draft, dedup, atomic failure cleanup, redaction, no publish/network behavior.
- **Verify:** focused draft tests; `npm test`; `npm run build`.
- **Stop:** adding publish links/actions or treating a draft as approved/publishable.

### P7 — adapter/event integration

- **Objective:** Normalize `session.idle` defensively, ignore unknown fields, preserve worktree fallback, recursion guard, and isolate host API drift.
- **Tests:** session-vs-event payload precedence, malformed events, unknown event fields, worktree fallback, duplicate event behavior, plugin export shape.
- **Verify:** plugin tests, typecheck, build.
- **Stop:** importing internal OpenCode types or invoking skills/commands.

### P8 — project documentation and migration

- **Objective:** Document local directories, configuration, status codes, observability, migration from existing drafts, disable/rollback, and explicit exclusions.
- **Tests:** documentation examples/schema paths match implementation; migration never rewrites existing drafts; no network/publishing claims.
- **Verify:** `npm run format`; documentation checklist in review.
- **Stop:** documenting global skill as installed or describing unsupported APIs.

### P9 — global skill and references

- **Objective:** Author the planned global `technical-blogging` skill and seven references: phase brief, base contract, draft template, ledger, compaction, content memory, and any approved reference index.
- **Scope:** human/agent enrichment and review only; no plugin execution instructions beyond reading artifacts; publication remains outside.
- **Writing-skills methodology:** define pressure scenarios first; run baseline against the starter skill; record concrete violations; author minimal trigger-oriented `SKILL.md`; pressure-test compliance; close loopholes; keep frontmatter valid and descriptions trigger-only. Do not claim installation in project docs unless the global files actually exist.
- **Tests:** pressure scenarios for evidence-before-prose, secret/path review, derived-vs-raw distinction, unresolved preservation, no publishing, and no plugin skill invocation; frontmatter/name/reference-link checks; word-count and discoverability review.
- **Verify:** writing-skills pressure-test record plus manual reference consistency check.
- **Stop:** unsupported direct OpenCode invocation, publishing workflow, or unbounded memory guidance.

### P10 — integration and regression

- **Objective:** Prove the complete lifecycle and preserve existing behavior.
- **Required matrix:** symlink safety; secret redaction; fingerprint dedup; compaction preservation/regeneration; ledger integrity/append-only behavior; quality classification; draft output/frontmatter; recursion; atomic failure cleanup; memory bounds/export; adapter malformed payloads; no network/publishing.
- **Verify:** `npm test`; `npm run typecheck`; `npm run build`; `npm run format`. Capture outputs in the handoff.
- **Stop:** any failing legacy test, artifact leakage, partial write, or ambiguity in review boundary.

## Review and approval gates

1. **Plan gate:** user approves this plan and packet boundaries before P1-P10 development starts.
2. **Implementation gate:** engineer completes packets with focused tests and exact command evidence.
3. **Security/privacy gate:** independently inspect path containment, symlink handling, redaction coverage, atomic writes, memory export, and absence of network/publishing.
4. **Documentation/skill gate:** independently verify schemas, paths, rollback instructions, and skill pressure-test evidence.
5. **Integration gate:** all commands in P10 pass and existing tests remain green.
6. **Review gate:** independent reviewer checks implementation against this plan/spec; failures return only through a bounded correction packet and fresh verification.
7. **Release boundary:** no release, publication, remote action, or global integration occurs without a separate explicit approval; this plan does not authorize any of them.

## Acceptance and completion definition

The implementation is ready for review only when every required regression in P10 passes, raw/derived provenance is demonstrable, all persisted artifacts are redacted and contained, project-local memory is bounded, skill references are pressure-tested, and the engineer returns the packet contract. Completion of planning means only these artifacts exist; no implementation or global skill/config change is performed by the analyst.
