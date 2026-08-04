import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli } from "../src/cli.js";

test("CLI init is idempotent and preserves unknown config keys", async () => {
  const root = await mkdtemp(join(tmpdir(), "loom-cli-"));
  const path = join(root, "opencode.json");
  await writeFile(
    path,
    JSON.stringify({ custom: { keep: true }, plugin: ["other"] }),
  );
  await runCli("init", { path });
  await runCli("init", { path });
  const config = JSON.parse(await readFile(path, "utf8"));
  assert.deepEqual(config.custom, { keep: true });
  assert.deepEqual(config.plugin, ["other", "@egistr/insight-loom"]);
});

test("status and doctor are read-only and malformed config fails closed", async () => {
  const root = await mkdtemp(join(tmpdir(), "loom-cli-"));
  const path = join(root, "opencode.json");
  await writeFile(path, "{");
  await assert.rejects(() => runCli("status", { path }), /malformed/);
  await assert.rejects(() => runCli("doctor", { path }), /malformed/);
});

test("uninstall requires confirmation and removes only exact plugin", async () => {
  const root = await mkdtemp(join(tmpdir(), "loom-cli-"));
  const path = join(root, "opencode.json");
  await writeFile(
    path,
    JSON.stringify({
      plugin: ["@egistr/insight-loom-extra", "@egistr/insight-loom"],
    }),
  );
  await assert.rejects(() => runCli("uninstall", { path }), /--yes/);
  await runCli("uninstall", { path, yes: true });
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")).plugin, [
    "@egistr/insight-loom-extra",
  ]);
});

test("CLI rejects traversal paths", async () => {
  await assert.rejects(
    () => runCli("status", { path: "../opencode.json" }),
    /traversal/,
  );
});
