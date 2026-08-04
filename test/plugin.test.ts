import test from "node:test";
import assert from "node:assert/strict";
import plugin from "../src/plugin.js";
import { normalizeIdleEvent } from "../src/opencode-adapter.js";

test("adapter normalizes malformed host events without throwing", () => {
  assert.deepEqual(normalizeIdleEvent(null), {});
  assert.deepEqual(normalizeIdleEvent("unexpected"), {});
  assert.equal(normalizeIdleEvent({ worktree: 42 }).worktree, 42);
});

test("exports the OpenCode session idle plugin hook", () => {
  assert.equal(typeof plugin["session.idle"], "function");
});
