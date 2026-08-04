import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPlugin, writeAtomic } from "../src/index.js";
import { compact, compactPath } from "../src/compaction.js";
import { contentHash } from "../src/contracts.js";
import { persistMemory, loadMemory, memoryEntryHash } from "../src/memory.js";
import { writeRawEvidenceRecord, newRawEvidenceRecord } from "../src/ledger.js";

test("compaction is idempotent and deterministic across regenerations", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-compact-"));
  await writeAtomic(
    root,
    { summary: "stable compaction candidate", tests: ["pass"] },
    { enabled: true },
  );

  const first = await compact(root);
  const content = await readFile(compactPath(root), "utf8");
  await import("node:fs/promises").then((fs) =>
    fs.writeFile(
      compactPath(root),
      content
        .replace("<!-- sourceHash", "<!-- mutation")
        .replace("generatedAt intentionally omitted", "inserted"),
    ),
  );
  const second = await compact(root);

  assert.equal(first.status, "regenerated");
  assert.equal(second.status, "regenerated");
  assert.equal(first.viewHash, second.viewHash);
  const finalContent = await readFile(first.path, "utf8");
  assert.match(finalContent, /DERIVED VIEW/);
});

test("raw evidence record remains immutable after creation", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-raw-"));
  await mkdir(join(root, "docs", "blog", ".ledger", "evidence"), {
    recursive: true,
  });
  const operationId = "8b908b66-5c9f-4bfa-8b0f-a8d50b8a4e01";
  const record = newRawEvidenceRecord(
    operationId,
    root,
    {
      id: "src-1",
      fingerprint: "a".repeat(16),
      timestamp: new Date().toISOString(),
      worktree: root,
      sessionId: "s1",
      summary: "immutable check",
      changedFiles: [],
      commands: [],
      tests: [],
      errors: [],
      decisions: [],
      unresolved: [],
      recursion: false,
    },
    "draft",
    "ok",
    null,
    [
      {
        kind: "operation",
        id: operationId,
        path: null,
        operationId,
        sourceId: null,
      },
    ],
  );
  const path = await writeRawEvidenceRecord(root, record);
  await assert.rejects(
    () => writeRawEvidenceRecord(root, record),
    /already exists/,
  );

  const persisted = JSON.parse(
    (await readFile(path, "utf8")).replace(/^<!--[^>]*-->\n\n/, ""),
  );
  assert.equal(persisted.immutable, true);
  assert.equal(persisted.derived, false);
  assert.equal(
    persisted.contentHash,
    contentHash({ ...persisted, contentHash: undefined }),
  );
});

test("memory persistence records provenance and respects bounds", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-memory-"));
  const operationId = "9f8b5b76-4d8a-4c3d-9b3b-7c9d6b8a3c02";
  const result = await persistMemory(
    root,
    [
      {
        entryId: "mem-1",
        operationId,
        sourceIds: ["src-1"],
        kind: "draft",
        text: "summary evidence",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        backedBy: [],
        contentHash: "",
        persistenceStatus: "not-requested",
      },
    ],
    { optIn: true, maxEntries: 1 },
  );
  assert.equal(result?.persistenceStatus, "succeeded");
  const loaded = await loadMemory(root);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].entryId, "mem-1");
  assert.equal(loaded[0].operationId, operationId);
  assert.equal(loaded[0].persistenceStatus, "succeeded");
  assert.equal(typeof loaded[0].contentHash, "string");
  assert.ok(loaded[0].contentHash.length > 0);
  assert.equal(loaded[0].contentHash, memoryEntryHash(loaded[0]));

  const overfilled = await persistMemory(
    root,
    Array.from({ length: 3 }, (_, i) => ({
      entryId: `mem-bound-${i}`,
      operationId,
      sourceIds: [],
      kind: "draft",
      text: "overflow",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      backedBy: [],
      contentHash: "",
      persistenceStatus: "not-requested" as const,
    })),
    { optIn: true, maxEntries: 2 },
  );
  assert.equal(overfilled?.persistenceStatus, "succeeded");
  const bounded = await loadMemory(root, { maxEntries: 2 });
  assert.ok(bounded.length <= 2);
});

test("memory partial-failure leaves existing entries intact", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-memory-fail-"));
  await persistMemory(
    root,
    [
      {
        entryId: "mem-existing",
        operationId: "0f1a2b3c-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
        sourceIds: [],
        kind: "draft",
        text: "existing",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        backedBy: [],
        contentHash: "",
        persistenceStatus: "not-requested",
      },
    ],
    { optIn: true },
  );

  const failResult = await persistMemory(
    root,
    [
      {
        entryId: "mem-fail",
        operationId: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
        sourceIds: [],
        kind: "draft",
        text: "new",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        backedBy: [],
        contentHash: "",
        persistenceStatus: "not-requested",
      },
    ],
    { optIn: false },
  );
  assert.equal(failResult, null);
  const after = await loadMemory(root);
  assert.equal(after.length, 1);
  assert.equal(after[0].entryId, "mem-existing");
});

test("observability events isolate from lifecycle result semantics", async () => {
  const events: Array<Record<string, unknown>> = [];
  const plugin = createPlugin({
    enabled: true,
    observe: (event) => events.push({ ...event }),
  });
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-observe-"));
  await plugin["session.idle"]({
    worktree: root,
    session: { summary: "observe lifecycle", tests: ["pass"] },
  });
  assert.ok(events.some((e) => e.type === "operation"));
  assert.ok(events.some((e) => e.type === "draft"));

  const failingPlugin = createPlugin({
    enabled: true,
    observe: () => {
      throw new Error("observer failure");
    },
  });
  const result = await failingPlugin["session.idle"]({
    worktree: await mkdtemp(join(tmpdir(), "blog-lifecycle-observe-fail-")),
    session: { summary: "observer fail", tests: ["pass"] },
  });
  assert.ok(result, "lifecycle result must not depend on observer success");
});

test("legacy migration is opt-in, body-preserving, and idempotent", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-migration-"));
  await mkdir(join(root, "docs", "blog"), { recursive: true });
  const legacyContent =
    "---\ntitle: legacy\ndraft: true\n---\n\nBody preserved\n";
  await readFile(join(root, "docs", "blog"), "utf8").catch(() => undefined);
  const { writeFile } = await import("node:fs/promises");
  await writeFile(join(root, "docs", "blog", "draft-old.md"), legacyContent);

  const { migrateLegacyDrafts } = await import("../src/migration.js");
  const first = await migrateLegacyDrafts(root, { enabled: false });
  assert.equal(first.migrated.length, 0);
  assert.equal(first.skipped.length, 1);

  const second = await migrateLegacyDrafts(root, { enabled: true });
  assert.equal(second.migrated.length, 1);
  assert.ok(second.migrated[0].bodyPreserved);
  assert.equal(second.migrated[0].warning, "inferred provenance");
  assert.equal(second.migrated[0].approvalClaimed, false);

  const third = await migrateLegacyDrafts(root, { enabled: true });
  assert.equal(
    third.migrated.length,
    0,
    "idempotent rerun must not duplicate records",
  );

  const migratedFile = await readFile(
    second.migrated[0].destinationPath,
    "utf8",
  );
  assert.match(migratedFile, /legacy-compat/);
  assert.match(migratedFile, /Body preserved/);
  assert.ok(
    !migratedFile.includes("publicationState"),
    "no publication claims",
  );
});

test("rollback disables new lifecycle writes without destroying artifacts", async () => {
  const root = await mkdtemp(join(tmpdir(), "blog-lifecycle-rollback-"));
  const plugin = createPlugin({ enabled: true });
  await plugin["session.idle"]({
    worktree: root,
    session: { summary: "pre-rollback draft", tests: ["pass"] },
  });

  const { rollbackLifecycle } = await import("../src/migration.js");
  const rollback = await rollbackLifecycle(root);
  assert.equal(rollback.disabled, true);

  const after = await writeAtomic(
    root,
    { summary: "post-rollback draft", tests: ["pass"] },
    { enabled: true },
  );
  assert.equal(after, null, "new writes must be disabled after rollback");
  const blogFiles = await import("node:fs/promises").then((fs) =>
    fs.readdir(join(root, "docs", "blog")).catch(() => [] as string[]),
  );
  assert.ok(
    blogFiles.some((name) => name.startsWith("draft-")),
    "existing artifacts must remain",
  );
});

test("legacy migration rejects symlinked and non-regular sources without leaking partial writes", async () => {
  const root = await mkdtemp(
    join(tmpdir(), "blog-lifecycle-migration-symlink-"),
  );
  const { writeFile, symlink, lstat } = await import("node:fs/promises");
  await mkdir(join(root, "docs", "blog", "target-dir"), { recursive: true });
  try {
    await symlink(
      join(root, "docs", "blog", "target-dir"),
      join(root, "docs", "blog", "symlink-dir"),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EPERM") return;
    throw error;
  }
  const { migrateLegacyDrafts } = await import("../src/migration.js");
  const report = await migrateLegacyDrafts(root, { enabled: true });
  assert.equal(report.migrated.length, 0, "must not migrate symlinked entry");
  assert.ok(report.skipped.includes("symlink-dir"));
  const destination = join(
    root,
    "docs",
    "blog",
    "symlink-dir.legacy-compat.json",
  );
  await assert.rejects(() => readFile(destination, "utf8"));

  await writeFile(
    join(root, "docs", "blog", "real-draft.md"),
    "---\ntitle: ok\ndraft: true\n---\n\nBody\n",
  );
  const realReport = await migrateLegacyDrafts(root, { enabled: true });
  assert.equal(realReport.migrated.length, 1);
  assert.equal(
    realReport.migrated[0].sourcePath,
    join(root, "docs", "blog", "real-draft.md"),
  );
  await import("node:fs/promises").then(async (fs) => {
    const candidates = await fs.readdir(join(root, "docs", "blog"));
    const tmpFile = candidates.find((n) =>
      n.startsWith(
        `${realReport.migrated[0].destinationPath.split(/[\\/]/).pop()}.tmp-`,
      ),
    );
    assert.equal(tmpFile, undefined, "temp artifact must be cleaned up");
  });
});

test("compaction writes typed lineage and treats repeated identical content as unchanged", async () => {
  const root = await mkdtemp(
    join(tmpdir(), "blog-lifecycle-compaction-lineage-"),
  );
  await writeAtomic(
    root,
    { summary: "lineage compaction check", tests: ["pass"] },
    { enabled: true },
  );
  const first = await compact(root);
  const second = await compact(root);
  assert.equal(first.status, "regenerated");
  assert.equal(second.status, "unchanged");
  assert.equal(first.viewHash, second.viewHash);

  const lineagePath = `${first.path}.lineage.json`;
  const lineage = JSON.parse(await readFile(lineagePath, "utf8")) as Record<
    string,
    unknown
  >;
  assert.equal(lineage.recordType, "compaction-view");
  assert.equal(lineage.derived, true);
  assert.equal(typeof lineage.artifactId, "string");
  assert.ok(Array.isArray(lineage.sourceRecordIds));
  assert.ok(lineage.sourceRecordIds.length > 0);
  assert.ok(Array.isArray(lineage.lineage));
  assert.ok(lineage.lineage.length >= lineage.sourceRecordIds.length);

  await writeFile(
    first.path,
    (await readFile(first.path, "utf8"))
      .replace("DERIVED VIEW", "mutated derived")
      .replace(first.viewHash, "0".repeat(64)),
  );
  const third = await compact(root);
  assert.equal(third.status, "regenerated");
});
