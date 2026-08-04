import test from "node:test";
import assert from "node:assert/strict";
import {
  artifactId,
  contentHash,
  hasValidLineage,
  isOperationId,
  lineage,
  newOperationId,
  recordId,
  sourceId,
} from "../src/contracts.js";

test("contracts generate opaque UUID operations and stable identities", () => {
  const operation = newOperationId();
  assert.equal(isOperationId(operation), true);
  const payload = { summary: "token=secret", files: ["src/a.ts"] };
  assert.equal(sourceId(payload, "session"), sourceId(payload, "session"));
  assert.equal(recordId(operation, "src-a"), recordId(operation, "src-a"));
  assert.notEqual(
    artifactId("draft", operation),
    artifactId("view", operation),
  );
  assert.doesNotMatch(contentHash(payload), /secret/);
});

test("lineage requires typed upstream references", () => {
  const operationId = newOperationId();
  const ref = lineage({
    kind: "record",
    id: "record-1",
    path: ".ledger/evidence/record-1.md",
    operationId,
    sourceId: "src-1",
  });
  assert.equal(hasValidLineage([ref], operationId), true);
  assert.equal(hasValidLineage([], operationId), false);
  assert.equal(hasValidLineage([{ ...ref, id: "" }], operationId), false);
});

test("malformed operation IDs are rejected", () => {
  assert.equal(isOperationId("op-2026-01-01"), false);
  assert.equal(isOperationId(null), false);
});
