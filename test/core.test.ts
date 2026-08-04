import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  readFile,
  symlink,
  writeFile as fsWriteFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createPlugin,
  fingerprint,
  isContained,
  qualify,
  redact,
  writeAtomic,
} from "../src/index.js";
import { compact } from "../src/compaction.js";
import { readLedger, ledgerRoot, writeLedger } from "../src/ledger.js";
import { boundMemory, exportMemory, type MemoryEntry } from "../src/memory.js";

test("qualifies only significant evidence", () => {
  assert.equal(qualify({ summary: "x" }), false);
  assert.equal(qualify({ summary: "x", tests: ["ok"] }), true);
  assert.equal(
    qualify({ summary: "x", tests: ["ok"], recursion: true }),
    false,
  );
});
test("redacts secrets and fingerprints deterministically", () => {
  const safe = redact(
    '{"api_key":"abc","credential":"xyz"} Bearer abc.def password: nope',
  );
  assert.doesNotMatch(safe, /abc|xyz|abc\.def|nope/);
  assert.equal(fingerprint({ summary: "x" }), fingerprint({ summary: "x" }));
});
test("contains paths only under worktree", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  await mkdir(join(root, "docs", "blog"), { recursive: true });
  assert.equal(await isContained(root, join(root, "docs/blog/a.md")), true);
  assert.equal(await isContained(root, join(root, "../esc")), false);
});
test("writes frontmatter atomically and deduplicates", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  const e = { summary: "Built feature password=bad", tests: ["pass"] };
  const p = await writeAtomic(root, e, {
    enabled: true,
    now: new Date("2026-01-01T00:00:00Z"),
  });
  assert.ok(p);
  assert.match(await readFile(p, "utf8"), /draft: true/);
  const output = await readFile(p, "utf8");
  assert.match(output, /REDACTED/);
  assert.equal(
    output.split("\n").filter((line) => line.startsWith("date:")).length,
    1,
  );
  assert.equal(await writeAtomic(root, e, { enabled: true }), null);
});
test("keeps multiline summaries inside quoted frontmatter", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  const p = await writeAtomic(
    root,
    { summary: "first\n draft: false", tests: ["pass"] },
    { enabled: true },
  );
  assert.ok(p);
  const output = await readFile(p, "utf8");
  assert.match(output, /title: "first draft: false"/);
  assert.doesNotMatch(output, /title: "first\n/);
});
test("rejects symlinked docs/blog directories", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  const outside = await mkdtemp(join(tmpdir(), "outside-"));
  await mkdir(join(root, "docs"));
  await symlink(outside, join(root, "docs", "blog"), "junction");
  await assert.rejects(
    () =>
      writeAtomic(root, { summary: "x", tests: ["pass"] }, { enabled: true }),
    /containment/,
  );
});
test("rejects symlinked docs ancestors before recursive mkdir", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  const outside = await mkdtemp(join(tmpdir(), "outside-"));
  await symlink(outside, join(root, "docs"), "junction");
  await assert.rejects(
    () =>
      writeAtomic(root, { summary: "x", tests: ["pass"] }, { enabled: true }),
    /containment/,
  );
  assert.equal(
    await import("node:fs/promises").then(({ access }) =>
      access(join(outside, "blog"))
        .then(() => true)
        .catch(() => false),
    ),
    false,
  );
});
test("uses configured minimum signal environment", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  assert.ok(
    await writeAtomic(
      root,
      { summary: "x" },
      { enabled: true, env: { OPENCODE_TECH_BLOG_MIN_SIGNALS: "1" } },
    ),
  );
});
test("plugin recursion guard and duplicate guard", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  const plugin = createPlugin({ enabled: true });
  const e = { worktree: root, session: { summary: "done", tests: ["pass"] } };
  assert.ok(await plugin["session.idle"](e));
  assert.equal(await plugin["session.idle"](e), null);
});

test("compaction preserves every source fingerprint and redacts its rendered fields", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  await writeLedger(
    root,
    {
      sessionId: "s1",
      summary: "kept token=secret",
      changedFiles: ["src/a.ts"],
      tests: ["pass"],
    },
    "draft",
    "ok",
  );
  await writeLedger(
    root,
    { sessionId: "s2", summary: "other", commands: ["npm test"] },
    "ledgerOnly",
    "thin",
  );
  const compactResult = await compact(root, "s1");
  const output = await readFile(compactResult.path, "utf8");
  assert.match(output, /DERIVED VIEW/);
  assert.match(output, /Source: \.ledger\/evidence\/[a-f0-9]{16}\.md/);
  assert.match(output, /kept token=\[REDACTED\]/);
  assert.doesNotMatch(output, /secret/);
  assert.doesNotMatch(output, /other/);
});

test("ledger reads valid records and fails closed on malformed JSON", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-"));
  await writeLedger(root, { summary: "valid", tests: ["pass"] }, "draft", "ok");
  await fsWriteFile(
    join(ledgerRoot(root), "evidence", "malformed.md"),
    "not json",
  );
  await assert.rejects(() => readLedger(root), SyntaxError);
});

test("malformed adapter payloads normalize without leaking values", () => {
  const root = "C:/worktree";
  const normalized = (
    requireNormalizeEvidence as (e: unknown, w: string) => any
  )(
    {
      summary: 42,
      tests: ["ok", 7, { bad: true }],
      recursion: "true",
      token: "secret",
    },
    root,
  );
  assert.equal(normalized.summary, "");
  assert.deepEqual(normalized.tests, ["ok"]);
  assert.equal(normalized.recursion, false);
  assert.doesNotMatch(JSON.stringify(normalized), /secret/);
});

test("memory export is opt-in and respects age, count, and text bounds", () => {
  const now = Date.now();
  const entries: MemoryEntry[] = Array.from({ length: 4 }, (_, i) => ({
    id: `${i}`,
    kind: "k",
    text: `password=x ${"a".repeat(20)}`,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now - i * 86400000).toISOString(),
    backedBy: [],
  }));
  assert.deepEqual(exportMemory(entries), []);
  const bounded = boundMemory(entries, {
    maxEntries: 2,
    maxEntrySize: 5,
    maxAgeDays: 2,
  });
  assert.equal(bounded.length, 2);
  assert.ok(bounded.every((e) => e.text.length <= 5 && !e.text.includes("x")));
});

function requireNormalizeEvidence(e: unknown, w: string) {
  return requireNormalizeEvidenceImpl(e, w);
}
import { normalizeEvidence as requireNormalizeEvidenceImpl } from "../src/types.js";
