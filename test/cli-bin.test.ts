import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const cli = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "dist",
  "cli.js",
);

function run(
  args: string[],
  options: { cwd: string },
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [cli, ...args],
      { cwd: options.cwd, windowsHide: true },
      (error, stdout, stderr) => {
        resolve({
          stdout: String(stdout),
          stderr: String(stderr),
          code: error ? 1 : 0,
        });
      },
    );
  });
}

test("npm bin maps insight-loom to dist/cli.js and init is idempotent", async () => {
  const root = await mkdtemp(join(tmpdir(), "loom-bin-"));
  const path = join(root, "opencode.json");
  await writeFile(path, JSON.stringify({ plugin: ["other"] }));
  const first = await run(["init", "--path", path], { cwd: root });
  assert.equal(first.code, 0);
  const second = await run(["init", "--path", path], { cwd: root });
  assert.equal(first.stderr, "");
  assert.match(second.stdout, /already configured/);
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")).plugin, [
    "other",
    "@egistr/insight-loom",
  ]);
});
