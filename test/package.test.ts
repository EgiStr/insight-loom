import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

const projectRoot = dirname(fileURLToPath(import.meta.url));
const dist = join(projectRoot, "..", "dist");

test("root package main points to compiled plugin", async () => {
  const pkg = await import("../package.json", { with: { type: "json" } });
  assert.equal(pkg.default.main, "./dist/plugin.js");
});

test("root package exports resolve to compiled plugin", async () => {
  const pkg = await import("../package.json", { with: { type: "json" } });
  assert.equal(pkg.default.exports["."], "./dist/plugin.js");
  assert.equal(pkg.default.exports["./plugin"], "./dist/plugin.js");
});

test("main and export subpaths resolve to the same file", async () => {
  const pkg = await import("../package.json", { with: { type: "json" } });
  const require = createRequire(resolve(projectRoot, "package.json"));
  const root = require.resolve("..");
  const subpath = require.resolve("../dist/plugin.js");
  assert.equal(root, subpath);
});

test("resolved plugin exports session.idle handler", async () => {
  const plugin = await import("../dist/plugin.js");
  assert.equal(typeof plugin.default["session.idle"], "function");
});

test("package tarball includes plugin and skills directories", async () => {
  const pkg = await import("../package.json", { with: { type: "json" } });
  assert.deepEqual(pkg.default.files, [
    "dist",
    "skill",
    "LICENSE",
    "README.md",
    "CONTRIBUTING.md",
    "bin",
  ]);
});

test("package exposes an npx-compatible CLI bin", async () => {
  const pkg = await import("../package.json", { with: { type: "json" } });
  assert.equal(pkg.default.bin["insight-loom"], "./dist/cli.js");
  assert.equal(pkg.default.exports["./cli"], "./dist/cli.js");
});
