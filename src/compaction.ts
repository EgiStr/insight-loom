import { readLedger, ledgerRoot } from "./ledger.js";
import { writeFile, mkdir, rename, rm, readFile } from "node:fs/promises";
import { isContained } from "./types.js";
import { join } from "node:path";
import { redact } from "./privacy.js";
import {
  contentHash,
  artifactId,
  lineage,
  type CompactionView,
} from "./contracts.js";

async function readLedgerSafe(worktree: string, sessionId?: string) {
  const names = await import("node:fs/promises").then((fs) =>
    fs
      .readdir(join(ledgerRoot(worktree), "evidence"))
      .catch(() => [] as string[]),
  );
  const kept: import("./types.js").LedgerRecord[] = [];
  const corrupt: string[] = [];
  for (const name of names) {
    if (!name.endsWith(".md")) continue;
    try {
      const records = await readLedger(worktree);
      const record = records.find((r) => `${r.fingerprint}.md` === name);
      if (record && (!sessionId || record.sessionId === sessionId))
        kept.push(record);
    } catch {
      corrupt.push(name);
    }
  }
  return { records: kept, corrupt };
}

export interface CompactionResult {
  status: "unchanged" | "regenerated" | "empty" | "failure" | "skipped";
  path: string;
  viewHash: string;
  corruptSources: string[];
  reason?: string;
}

export function compactPath(worktree: string, sessionId?: string) {
  return join(
    ledgerRoot(worktree),
    "views",
    `session-${sessionId || "all"}-compacted.md`,
  );
}

export async function compact(
  worktree: string,
  sessionId?: string,
): Promise<CompactionResult> {
  const root = ledgerRoot(worktree),
    dir = join(root, "views");
  if (!(await isContained(worktree, dir)))
    throw new Error("path containment violation");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `session-${sessionId || "all"}-compacted.md`);
  if (!(await isContained(worktree, path)))
    throw new Error("path containment violation");

  let records: import("./types.js").LedgerRecord[] = [];
  let corruptSources: string[] = [];
  try {
    const result = await readLedgerSafe(worktree, sessionId);
    records = result.records;
    corruptSources = result.corrupt;
  } catch (err) {
    return {
      status: "failure",
      path,
      viewHash: "",
      corruptSources,
      reason: `ledger read failed: ${String(err)}`,
    };
  }

  const sorted = records
    .slice()
    .sort((a, b) => a.fingerprint.localeCompare(b.fingerprint));
  const sourceHash = contentHash(sorted.map((r) => r.fingerprint));
  const renderedBody = [
    "<!-- DERIVED VIEW: raw evidence remains source of truth -->",
    "<!-- generatedAt intentionally omitted for deterministic regeneration -->",
    `<!-- sourceHash: ${sourceHash} -->`,
    ...sorted.map(
      (r) =>
        `## ${r.fingerprint}\nSource: .ledger/evidence/${r.fingerprint}.md\n\n${redact(r.summary)}\n\nPaths:\n${r.changedFiles.map((x) => `- ${x}`).join("\n")}\n\nCommands:\n${r.commands.map((x) => `- ${x}`).join("\n")}\n\nErrors:\n${r.errors.map((x) => `- ${x}`).join("\n")}\n\nDecisions:\n${r.decisions.map((x) => `- ${x}`).join("\n")}\n\nTests:\n${r.tests.map((x) => `- ${x}`).join("\n")}\n\nUnresolved:\n${r.unresolved.map((x) => `- ${x}`).join("\n")}`,
    ),
  ].join("\n");
  const viewHash = contentHash(renderedBody);
  const body = `${renderedBody}\n<!-- viewHash: ${viewHash} -->`;
  const operationId = null;
  const view: CompactionView = {
    recordType: "compaction-view",
    derived: true,
    artifactId: artifactId("view", operationId ?? "all", viewHash),
    operationId,
    sourceRecordIds: sorted.map((r) => r.fingerprint),
    lineage: sorted.flatMap((r) => [
      lineage({
        kind: "record",
        id: r.fingerprint,
        path: `.ledger/evidence/${r.fingerprint}.md`,
        operationId: "legacy",
        sourceId: r.id,
      }),
      lineage({
        kind: "source",
        id: r.id,
        path: null,
        operationId: "legacy",
        sourceId: r.id,
      }),
    ]),
    viewHash,
  };
  const lineagePath = `${path}.lineage.json`;

  const existing = await readFile(path, "utf8").catch(() => "");
  const existingLineage = await readFile(lineagePath, "utf8").catch(() => "");
  if (existing === body && existingLineage.includes(viewHash)) {
    return { status: "unchanged", path, viewHash, corruptSources };
  }

  const tmp = `${path}.tmp`;
  try {
    await writeFile(tmp, body, { flag: "wx" });
    await rename(tmp, path);
    const lineageTmp = `${lineagePath}.tmp`;
    await writeFile(lineageTmp, JSON.stringify(view, null, 2) + "\n", {
      flag: "wx",
    });
    await rename(lineageTmp, lineagePath);
  } catch (error) {
    await rm(tmp, { force: true });
    return {
      status: "failure",
      path,
      viewHash,
      corruptSources,
      reason: `view write failed: ${String(error)}`,
    };
  }

  return {
    status:
      records.length === 0 && corruptSources.length === 0
        ? "empty"
        : "regenerated",
    path,
    viewHash,
    corruptSources,
  };
}
