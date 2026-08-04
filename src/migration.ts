import {
  access,
  mkdir,
  readFile,
  readdir,
  writeFile,
  lstat,
  rename,
  rm,
} from "node:fs/promises";
import { join } from "node:path";
import { isContained } from "./types.js";
import { contentHash } from "./contracts.js";

export interface MigrationConfig {
  enabled?: boolean;
}
export interface MigrationItem {
  sourcePath: string;
  destinationPath: string;
  bodyPreserved: boolean;
  warning: string;
  approvalClaimed: false;
}
export interface MigrationReport {
  migrated: MigrationItem[];
  skipped: string[];
}

function destinationPath(worktree: string, sourcePath: string) {
  return `${sourcePath}.legacy-compat.json`;
}

export async function migrateLegacyDrafts(
  worktree: string,
  config: MigrationConfig = {},
): Promise<MigrationReport> {
  const report: MigrationReport = { migrated: [], skipped: [] };
  const dir = join(worktree, "docs", "blog");
  if (config.enabled !== true) {
    const names = await readdir(dir).catch(() => [] as string[]);
    report.skipped.push(...names.filter((name) => name.endsWith(".md")));
    return report;
  }
  if (!(await isContained(worktree, dir))) return report;
  const names = await readdir(dir).catch(() => [] as string[]);
  for (const name of names.filter((entry) => entry.endsWith(".md"))) {
    const sourcePath = join(dir, name);
    const destination = destinationPath(worktree, sourcePath);
    if (
      !(await isContained(worktree, sourcePath)) ||
      !(await isContained(worktree, destination))
    ) {
      report.skipped.push(name);
      continue;
    }
    if (
      await access(destination)
        .then(() => true)
        .catch(() => false)
    )
      continue;
    let tmp: string | undefined;
    try {
      const stat = await lstat(sourcePath);
      if (!stat.isFile()) {
        report.skipped.push(name);
        continue;
      }
      const body = await readFile(sourcePath, "utf8");
      if (!body.includes("draft: true")) {
        report.skipped.push(name);
        continue;
      }
      await mkdir(dir, { recursive: true });
      const payload =
        JSON.stringify(
          {
            recordType: "legacy-compat",
            sourcePath: name,
            contentHash: contentHash(body),
            body,
            provenance: "inferred",
            warning: "inferred provenance",
            approvalClaimed: false,
          },
          null,
          2,
        ) + "\n";
      tmp = `${destination}.tmp-${Date.now()}`;
      await writeFile(tmp, payload, { flag: "wx" });
      await rename(tmp, destination);
      report.migrated.push({
        sourcePath,
        destinationPath: destination,
        bodyPreserved: true,
        warning: "inferred provenance",
        approvalClaimed: false,
      });
    } catch {
      if (tmp) await rm(tmp, { force: true }).catch(() => undefined);
      report.skipped.push(name);
    }
  }
  return report;
}

export async function rollbackLifecycle(worktree: string) {
  const path = join(worktree, "docs", "blog", ".ledger", "lifecycle-disabled");
  if (!(await isContained(worktree, path))) return { disabled: false, path };
  await mkdir(join(worktree, "docs", "blog", ".ledger"), { recursive: true });
  await writeFile(path, "disabled\n", { flag: "a" });
  return { disabled: true, path };
}
