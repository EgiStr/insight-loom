# IMPLEMENTATION PLAN — Direction C lifecycle/result model

**Date:** 2026-08-04  
**Status:** DRAFT — USER APPROVAL REQUIRED  
**Spec:** `docs/specs/2026-08-04-lifecycle-result-autoblogging.md`  
**Scope:** `C:\Users\egistr\opencode-technical-blogging` plus the explicitly planned bundled `skill/technical-blogging` assets. No implementation begins from this artifact.

## Decision, facts, assumptions

- **Decision:** implement the explicit operation manifest and six terminal result states selected in Direction C.
- **Required defaults:** UUID `operationId`; opt-in, body-preserving legacy migration; bounded local observability by count and 30-day age; requested memory persistence failure is `partial-failure`.
- **Observed baseline:** TypeScript/Node 20 package; 14 existing tests; current modules are `types`, `index`, `ledger`, `compaction`, `memory`, `privacy`, and defensive adapter/plugin; current implementation has partial ledger/compaction/memory support but lacks operation manifests, complete lineage, explicit failure outcomes, and boundary metadata.
- **Constraints:** project-local writes only; raw evidence is append-only and immutable; derived views are replaceable and deterministic; all persistence is redacted, contained, regular-file checked, and atomic; drafts always need human review and are not authorized; no network, publishing, credentials, shell, direct skill/command invocation, or unsupported host APIs.
- **Assumptions:** existing package scripts remain the verification baseline; schema helpers remain serializable/pure where possible; current `docs/blog/.ledger/evidence` is retained; migration is a separately authorized command/API within the project-local implementation, not automatic startup behavior.

## Recommended order and dependency graph

```text
G0 user approval
  -> P1 contracts/IDs/lineage
  -> P2 raw ledger + operation manifests
  -> P3 quality/state machine + draft boundary [P1,P2]
  -> P4 deterministic compaction [P1,P2]   (parallel with P3)
  -> P5 memory persistence semantics [P1,P2] (parallel with P3/P4)
  -> P6 observability [P1,P2,P3,P4,P5]     (can implement after contracts; integration follows)
  -> P7 lifecycle/index + defensive adapter integration [P2,P3,P4,P5,P6]
  -> P8 opt-in migration + rollback [P1,P2,P3]
  -> P9 complete bundled skill/reference package [G0; parallel with P1-P8]
  -> P10 project documentation [P1-P9]
  -> P11 integration/regression test matrix [P2-P10]
  -> G1 engineer self-verification
  -> G2 independent security/review/docs gates
  -> G3 user acceptance; release remains separately gated
```

Parallel lanes after approval: P1/P9; after P1/P2: P3/P4/P5. P6 may define event contracts early but its end-to-end integration waits for P3-P5. P8 must not run automatically. P10/P11 are final integration lanes.

## File structure map

| Rule          | Create/modify during implementation                                                             |
| ------------- | ----------------------------------------------------------------------------------------------- |
| contracts     | `src/types.ts` or `src/contracts.ts`; `test/contracts.test.ts`                                  |
| lifecycle     | `src/lifecycle.ts` or `src/index.ts`; `test/lifecycle.test.ts`                                  |
| raw evidence  | `src/ledger.ts`; `test/ledger.test.ts`                                                          |
| compaction    | `src/compaction.ts`; `test/compaction.test.ts`                                                  |
| memory        | `src/memory.ts`; `test/memory.test.ts`                                                          |
| observability | `src/observability.ts`; `test/observability.test.ts`                                            |
| adapter       | `src/opencode-adapter.ts`, `src/plugin.ts`; `test/plugin.test.ts`                               |
| migration     | `src/migration.ts`; `test/migration.test.ts`                                                    |
| docs          | `README.md`, `docs/**` implementation docs only                                                 |
| bundled skill | `skill/technical-blogging/SKILL.md` and all required `skill/technical-blogging/references/*.md` |
| integration   | `test/**`; no unrelated production files                                                        |

## Global quality bar and rollback

Every packet must preserve prior 14 tests and add focused tests. Every derived artifact must include valid typed lineage, operation/source IDs, content hashes, and redacted data. Any unknown subsystem outcome, failed integrity check, unsafe path, or unredactable value stops success claims. On rollback, disable lifecycle/ledger/memory writes, leave artifacts inert and intact, read only known-valid records, and regenerate views from raw records after correction; never edit raw evidence or draft prose. No release/publishing/global installation is authorized by this plan.

## Approval gate

**No development, skill installation, migration execution, or source/global configuration change may begin until the user explicitly approves this plan and packets.** A failed review returns only through an approved correction packet and fresh verification.

## Packet index

| ID  | Outcome                                                       | Depends         | Complexity |
| --- | ------------------------------------------------------------- | --------------- | ---------- |
| P1  | Contracts, UUID IDs, lineage, fixtures                        | G0              | deep       |
| P2  | Immutable raw ledger and operation manifests                  | P1              | deep       |
| P3  | Classification, lifecycle transitions, draft boundary         | P1,P2           | deep       |
| P4  | Idempotent evidence-preserving compaction                     | P1,P2           | standard   |
| P5  | Bounded memory with explicit failure semantics                | P1,P2           | standard   |
| P6  | Bounded local observability                                   | P1-P5 contracts | standard   |
| P7  | Kernel/adapter lifecycle integration                          | P2-P6           | deep       |
| P8  | Conservative opt-in migration and rollback                    | P1-P3           | standard   |
| P9  | Complete bundled skill/reference package                      | G0              | deep       |
| P10 | Project documentation and operational contract                | P1-P9           | standard   |
| P11 | Full lifecycle, failure, safety, and idempotence verification | P2-P10          | deep       |

See `.pocket/packets/P01.md` through `P11.md` for bounded task packets.

## Test matrix required by P11

| Area                   | Cases                                                                                                                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| States                 | drafted, ledger-only, rejected, guarded-rejection, partial-failure, failure; exactly one terminal result                                                                                           |
| Transitions            | received→normalized→classified; writing failures; partial-failure recovery; unknown/integrity violation→failure                                                                                    |
| IDs/lineage            | UUID operation ID; deterministic source ID; stable record ID; artifact IDs; retry gets new operation ID but reconciles source/fingerprint                                                          |
| Raw records            | redaction before persistence; immutable/append-only; hashes; contained regular files; malformed/corrupt/missing records fail closed                                                                |
| Compaction             | same inputs byte-equivalent; second run `unchanged`; no duplicate view; changed inputs regenerate atomically; raw bytes unchanged; unresolved/evidence fields retained                             |
| Memory                 | bounded count/size/30-day age; redacted and evidence-backed; requested write failure→partial-failure; no false success event; opt-in export only                                                   |
| Draft boundary         | mandatory operation/source/evidence lineage; `needs-human-review`; `not-authorized`; `manualReviewRequired`; no publish URL/command/token/approval claim                                           |
| Failure paths          | ledger failure blocks drafted; draft failure after ledger leaves usable ledger/no partial draft; compaction failure observable without invalidating prior draft; guard prevents unsafe persistence |
| Observability          | stable taxonomy; redacted bounded fields; duration bucket; retention; oldest-drop counter; logging never changes result                                                                            |
| Migration              | opt-in only; legacy-compat manifest; inferred provenance warning; body-preserving; unreadable/ambiguous listed; rerun idempotent; rollback leaves artifacts intact                                 |
| Compatibility/security | existing enable/disable/dry-run/minSignals/fingerprint/recursion/containment/atomic behavior; malformed adapter fields; symlink rejection; no network/shell/direct skill invocation                |

## Gates and acceptance

1. Plan approval (this document).
2. Packet-level engineer verification with exact commands/output.
3. Independent reviewer security/privacy gate.
4. Independent skill/documentation gate.
5. Full integration gate: `npm test`, `npm run typecheck`, `npm run build`, `npm run format`.
6. User acceptance before any release or external action.

**Completion of planning means only this plan and packets exist.**
