# Specification evidence ledger

**Date:** 2026-08-03
**Scope:** Evidence-first OpenCode autoblogging specification

## Repository evidence

- `README.md`: current plugin is conservative, local-only, opt-in, redacting, path-contained, atomic, and explicitly non-publishing.
- `src/index.ts`: current `session.idle` lifecycle, signal-based qualification, redaction, fingerprint deduplication, symlink-aware containment, and atomic draft writes.
- `src/opencode-adapter.ts`: adapter deliberately uses a defensive generic plugin shape because exact OpenCode typings are version-sensitive.
- `test/core.test.ts`: current tests cover significant evidence, secrets, deterministic fingerprints, path containment, atomic writes, duplicate handling, recursion, and symlink rejection.
- `skill/technical-blogging/SKILL.md`: existing starter skill already establishes evidence-backed drafts, manual enrichment, secret/path review, and no publishing; this specification expands it into a planned global skill/reference architecture.

## Approved decisions incorporated

- Ledger location: `docs/blog/.ledger/`.
- Structured compaction preserves exact paths, commands, errors, decisions, test outcomes, and unresolved state; summaries are derived views.
- Quality gate targets improvements, solved problems, optimization, debugging, architecture decisions, experiments, migrations, and significant engineering work, not trivial edits.
- Content memory is project-local by default, bounded, redacted, and evidence-backed; cross-project memory requires explicit opt-in and excludes secrets.
- Drafts are Markdown under `docs/blog/*`; human review is required.
- Publishing integration, including automatic API or open-source publication, is excluded.
- A new global `technical-blogging` skill is planned with phase/base references; it is not claimed to be installed.

## External source set supplied by prior research

- OpenCode plugin documentation: `https://opencode.ai/docs/plugins`
- OpenCode configuration: `https://opencode.ai/docs/config`
- OpenCode permissions: `https://opencode.ai/docs/permissions`
- OpenCode commands: `https://opencode.ai/docs/commands`
- OpenCode skills: `https://opencode.ai/docs/skills`
- micode: `https://github.com/vtemian/micode`
- oh-my-opencode: `https://github.com/code-yeongyu/oh-my-opencode`
- HumanLayer: `https://www.humanlayer.com`
- HumanLayer ACE/FCA/QRSPI patterns, as supplied in the approved research context.
- Structured compaction research: incorporated as an evidence-preserving design pattern; the Factory.ai primary source was not conclusively located, so no unsupported Factory-specific API claim is made.

## Fact / assumption separation

### Verified or directly observed

- The repository contains the files and behaviors listed above.
- The README explicitly says no network requests, shell commands, or publishing are performed.
- The current implementation writes only beneath the worktree and has tests for symlink rejection and redaction.
- The approved research source set includes the listed OpenCode documentation and reference projects.

### Assumptions / design proposals

- One ledger file per raw evidence record is the initial implementation choice.
- `docs/blog/.memory/` is the proposed project-local content-memory location.
- A future implementation can distinguish `draft`, `ledgerOnly`, and `rejected` quality outcomes without breaking current numeric minimum-signal configuration.
- The exact stable OpenCode hook typings may vary, so the adapter should remain defensive.

## Self-review completed

- Checked for placeholders: none in the specification body.
- Checked for unsupported OpenCode APIs: no direct skill/command invocation or undocumented publishing API is specified.
- Checked for contradictions: publishing remains excluded throughout; raw evidence and derived views are separated consistently; the skill is explicitly planned, not claimed installed.
- Checked for missing gates: user approval gate before planning is explicit; implementation and review are deferred.
- Checked for privacy leakage: secrets, credentials, network calls, and external publication are explicitly excluded.
