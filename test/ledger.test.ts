import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, symlink, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ledgerRoot,
  writeRawEvidenceRecord,
  readRawEvidence,
  newRawEvidenceRecord,
  newManifest,
  writeOperationManifest,
  readOperationManifest,
} from "../src/ledger.js";
import {
  newOperationId,
  artifactId,
  lineage,
  hasValidLineage,
} from "../src/contracts.js";
import { normalizeEvidence } from "../src/types.js";

function makeEvidence(summary = "raw evidence", tests: string[] = ["pass"]) {
  return normalizeEvidence({ summary, tests }, "C:/worktree");
}

test("raw evidence record is immutable and append-only", async () => {
  const root = await mkdtemp(join(tmpdir(), "ledger-"));
  const operationId = newOperationId();
  const evidence = makeEvidence();
  const record = newRawEvidenceRecord(
    operationId,
    root,
    evidence,
    "draft",
    "ok",
    null,
    [lineage({ kind: "operation", id: operationId, path: null, operationId })],
  );
  const first = await writeRawEvidenceRecord(root, record);
  assert.ok(first);
  const records = await readRawEvidence(root);
  assert.equal(records.length, 1);
  assert.equal(records[0].immutable, true);
  assert.equal(records[0].derived, false);
  assert.equal(hasValidLineage(records[0].lineage, operationId), true);
});

test("duplicate raw evidence write is rejected", async () => {
  const root = await mkdtemp(join(tmpdir(), "ledger-dup-"));
  const operationId = newOperationId();
  const evidence = makeEvidence();
  const record = newRawEvidenceRecord(
    operationId,
    root,
    evidence,
    "draft",
    "ok",
    null,
    [lineage({ kind: "operation", id: operationId, path: null, operationId })],
  );
  await writeRawEvidenceRecord(root, record);
  await assert.rejects(
    () => writeRawEvidenceRecord(root, record),
    /already exists/,
  );
});

test("operation manifest is immutable after creation", async () => {
  const root = await mkdtemp(join(tmpdir(), "manifest-"));
  const operationId = newOperationId();
  const manifest = newManifest(operationId, artifactId("draft", operationId));
  const path = await writeOperationManifest(root, manifest);
  assert.ok(path);
  const second = await writeOperationManifest(root, manifest);
  assert.equal(path, second);
  const loaded = await readOperationManifest(root, operationId);
  assert.ok(loaded);
  assert.equal(loaded?.publicationState, "not-authorized");
  assert.equal(loaded?.reviewState, "not-applicable");
});

test("raw evidence rejects symlinked worktrees", async () => {
  const root = await mkdtemp(join(tmpdir(), "ledger-sym-"));
  const outside = await mkdtemp(join(tmpdir(), "ledger-outside-"));
  await mkdir(join(root, "docs"), { recursive: true });
  await symlink(outside, join(root, "docs", "blog"), "junction");
  const operationId = newOperationId();
  const record = newRawEvidenceRecord(
    operationId,
    root,
    makeEvidence(),
    "draft",
    "ok",
    null,
    [lineage({ kind: "operation", id: operationId, path: null, operationId })],
  );
  await assert.rejects(
    () => writeRawEvidenceRecord(root, record),
    /containment/,
  );
});
