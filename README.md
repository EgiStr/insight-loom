# Insight Loom

A conservative OpenCode plugin that turns significant completed work into local Markdown drafts. It observes `session.idle`, never publishes, never invokes skills or commands directly, and writes only to the active worktree's `docs/blog/` directory.

## Install

Install the plugin in your OpenCode project:

```sh
npm install insight-loom
```

Register the plugin using OpenCode's documented plugin configuration and point the import to `insight-loom/plugin`. This package is intentionally plugin-only: there is no executable entry, no automatic publishing integration, and no direct skill or command invocation from the plugin.

## Importable entry

- OpenCode plugin hook: `insight-loom/plugin`
- Internal helpers (advanced): `insight-loom`

## Safety and configuration

Drafting is opt-in: set `OPENCODE_TECH_BLOG_ENABLED=1`. Disable with `0`; dry-run with `OPENCODE_TECH_BLOG_DRY_RUN=1`. Optional `OPENCODE_TECH_BLOG_MIN_SIGNALS` defaults to 2. The plugin reads no credentials, makes no network requests, executes no shell commands, and rejects paths outside the current worktree. Writes use temp-file-plus-rename and exclusive deduplication fingerprints.

A draft is created only when idle evidence includes meaningful signals (for example changed files, tests, or an implementation summary) and excludes secrets. Use the bundled skill to manually enrich and publish drafts; publication is intentionally outside this plugin.

## Lifecycle and results

Every accepted operation produces one terminal result: `drafted`, `ledger-only`, `rejected`, `guarded-rejection`, `partial-failure`, or `failure`. Operation manifests under `docs/blog/.ledger/operations/` link redacted source records, derived artifacts, and review/publication metadata. See `docs/operational-contract.md` for layout, migration, rollback, and exclusions.

## Compatibility

The documented `session.idle` event and plugin registration are supported concepts, but exact TypeScript event typings can vary by OpenCode release. This package isolates the adapter types in `src/opencode-adapter.ts`; the adapter normalizes unknown fields, ignores unsafe inputs, and falls back to the process worktree. Direct plugin invocation of OpenCode skills/commands is not documented and is not attempted.

## Threat model

Untrusted event payloads may contain secrets, malformed paths, recursion markers, or oversized text. Inputs are bounded, redacted, normalized, deduplicated, and written only beneath the worktree. The recursion guard prevents drafts from triggering themselves. No external side effect is available.

## Development

`npm run typecheck`, `npm test`, `npm run build`, and `npm run format`. See `CONTRIBUTING.md` and `skill/technical-blogging/SKILL.md`.
