import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { contentHash } from "./contracts.js";
import { redact } from "./privacy.js";
import { isContained } from "./types.js";
const defaults = { maxEntries: 100, maxEntrySize: 2000, maxAgeDays: 30 };
export function memoryEntryHash(entry) {
  const { contentHash: _ignored, ...stable } = entry;
  return contentHash(stable);
}
export function boundMemory(entries, config = {}, now) {
  const max = config.maxEntries ?? defaults.maxEntries;
  const size = config.maxEntrySize ?? defaults.maxEntrySize;
  const maxDays = config.maxAgeDays ?? defaults.maxAgeDays;
  const cutoff = (now ?? new Date()).getTime() - maxDays * 86400000;
  return entries
    .filter((entry) => new Date(entry.updatedAt).getTime() >= cutoff)
    .slice(-max)
    .map((entry) => ({
      ...entry,
      text: redact(entry.text).slice(0, size),
      backedBy: entry.backedBy.slice(0, 100),
    }));
}
export function exportMemory(entries, optIn = false, config = {}) {
  return optIn && config.crossProject !== true
    ? boundMemory(entries, config)
    : [];
}
export function memoryRoot(worktree) {
  return join(worktree, "docs", "blog", ".ledger", "memory");
}
export async function loadMemory(worktree, config = {}) {
  if (config.crossProject === true)
    throw new Error(
      "cross-project memory requires explicit project-local opt-in",
    );
  const path = join(memoryRoot(worktree), "entries.json");
  if (!(await isContained(worktree, path)))
    throw new Error("path containment violation");
  try {
    const raw = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(raw)) return [];
    const entries = raw.map((entry) => ({
      ...entry,
      entryId: entry.entryId ?? entry.id,
      operationId: entry.operationId ?? "legacy",
      sourceIds: entry.sourceIds ?? [],
      persistenceStatus: entry.persistenceStatus ?? "succeeded",
      contentHash: entry.contentHash ?? memoryEntryHash(entry),
    }));
    return boundMemory(entries, config);
  } catch {
    return [];
  }
}
export async function persistMemory(worktree, entries, config = {}) {
  if (config.optIn !== true) return null;
  const root = memoryRoot(worktree);
  const path = join(root, "entries.json");
  if (
    !(await isContained(worktree, root)) ||
    !(await isContained(worktree, path))
  ) {
    return { path: "", persistenceStatus: "failed" };
  }
  try {
    await mkdir(root, { recursive: true });
    const existing = await loadMemory(worktree, config);
    const normalizedExisting = existing.map((entry) => ({
      ...entry,
      entryId: entry.entryId ?? entry.id,
    }));
    const normalizedNew = entries.map((entry) => ({
      ...entry,
      entryId: entry.entryId ?? entry.id,
      persistenceStatus: "succeeded",
    }));
    const merged = new Map(
      [...normalizedExisting, ...normalizedNew].map((entry) => {
        const hash = entry.contentHash || memoryEntryHash(entry);
        return [entry.entryId, { ...entry, contentHash: hash }];
      }),
    );
    const tmp = `${path}.tmp`;
    await writeFile(
      tmp,
      JSON.stringify(boundMemory([...merged.values()], config), null, 2) + "\n",
      { flag: "wx" },
    );
    await rename(tmp, path);
    return { path, persistenceStatus: "succeeded" };
  } catch {
    return { path, persistenceStatus: "failed" };
  }
}
