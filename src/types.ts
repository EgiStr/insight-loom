import { createHash } from "node:crypto";
import { redact } from "./privacy.js";

import type { DraftMetadataLineage } from "./contracts.js";

export type QualityStatus = "draft" | "ledgerOnly" | "rejected";
export type LifecycleResult =
  | "drafted"
  | "ledger-only"
  | "rejected"
  | "guarded-rejection"
  | "partial-failure"
  | "failure";
export interface Evidence {
  id?: unknown;
  sessionId?: unknown;
  summary?: unknown;
  changedFiles?: unknown;
  tests?: unknown;
  commands?: unknown;
  errors?: unknown;
  decisions?: unknown;
  unresolved?: unknown;
  recursion?: unknown;
  worktree?: unknown;
  [key: string]: unknown;
}
export interface NormalizedEvidence {
  id: string;
  fingerprint: string;
  timestamp: string;
  worktree: string;
  sessionId: string | null;
  summary: string;
  changedFiles: string[];
  commands: string[];
  tests: string[];
  errors: string[];
  decisions: string[];
  unresolved: string[];
  recursion: boolean;
}
export interface LedgerRecord extends NormalizedEvidence {
  qualityGateStatus: QualityStatus;
  qualityReason: string;
  draftPath: string | null;
  derivedFrom: string[];
}
export interface DraftConfig {
  enabled?: boolean;
  dryRun?: boolean;
  minSignals?: number;
  now?: Date;
  env?: Record<string, string | undefined>;
  memory?: import("./memory.js").MemoryConfig;
  observe?: (event: ObservabilityEvent) => void;
}
export interface ObservabilityEvent {
  type:
    | "operation"
    | "quality"
    | "ledger"
    | "draft"
    | "memory"
    | "compaction"
    | "guard"
    | "recovery"
    | "migration"
    | "containment"
    | "skipped";
  reason?: string;
  subsystem?: string;
  dryRun?: boolean;
  durationMs?: number;
  counts?: {
    ledger?: number;
    memory?: number;
    drafts?: number;
    dropped?: number;
    migrated?: number;
    compacted?: number;
  };
  warning?: string;
}
const list = (v: unknown) =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string")
        .map(redact)
        .slice(0, 100)
    : [];
export function normalizeEvidence(
  input: Evidence,
  worktree: string,
  now = new Date(),
): NormalizedEvidence {
  const summary =
    typeof input.summary === "string" ? redact(input.summary) : "";
  const base = {
    id: typeof input.id === "string" ? input.id : "",
    timestamp: now.toISOString(),
    worktree: redact(worktree),
    sessionId:
      typeof input.sessionId === "string" ? redact(input.sessionId) : null,
    summary,
    changedFiles: list(input.changedFiles),
    commands: list(input.commands),
    tests: list(input.tests),
    errors: list(input.errors),
    decisions: list(input.decisions),
    unresolved: list(input.unresolved),
    recursion: input.recursion === true,
  };
  const { timestamp: _timestamp, ...stable } = base;
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(stable))
    .digest("hex")
    .slice(0, 16);
  return { ...base, id: base.id || `evidence-${fingerprint}`, fingerprint };
}
export function fingerprint(e: Evidence): string {
  return normalizeEvidence(e, typeof e.worktree === "string" ? e.worktree : "")
    .fingerprint;
}
export function qualify(e: Evidence, minSignals = 2): boolean {
  return classifyQuality(e, minSignals).status === "draft";
}
export function frontmatter(
  e: Evidence,
  id: string,
  now = new Date(),
  evidencePath?: string,
): string {
  const title = redact(
    typeof e.summary === "string" ? e.summary : "Technical work draft",
  )
    .replace(/[\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim()
    .slice(0, 120);
  return `---\ntitle: "${title.replaceAll('"', '\\"')}"\ndate: ${now.toISOString()}\ndraft: true\nautoblogged: true\nfingerprint: ${id}\nevidence:\n  - "${evidencePath ?? `.ledger/evidence/${id}.md`}"\n---\n\n`;
}
export function classifyQuality(
  e: Evidence,
  minSignals = 2,
): { status: QualityStatus; reason: string } {
  if (e.recursion === true) return { status: "rejected", reason: "recursion" };
  const files = list(e.changedFiles);
  const summary = typeof e.summary === "string" ? e.summary.toLowerCase() : "";
  if (
    (files.length && files.every((f) => /(^|\/)(docs\/blog)(\/|$)/.test(f))) ||
    /formatting|whitespace|trivial rename|bot-only/.test(summary)
  )
    return { status: "rejected", reason: "low-signal or self-edit" };
  const signals = [
    summary,
    files.length ? "files" : "",
    list(e.tests).length ? "tests" : "",
    list(e.commands).length ? "commands" : "",
    list(e.decisions).length ? "decisions" : "",
    list(e.errors).length ? "errors" : "",
  ].filter(Boolean).length;
  const high =
    /solv|debug|optim|architect|migrat|experiment|root cause|decision|verification|test/.test(
      summary,
    ) || list(e.decisions).length > 0;
  return signals >= minSignals || high
    ? {
        status: "draft",
        reason: high
          ? "meaningful engineering work"
          : "minimum evidence threshold",
      }
    : signals > 0
      ? {
          status: "ledgerOnly",
          reason: "insufficient evidence for draft",
        }
      : { status: "rejected", reason: "no evidence" };
}
export async function isContained(
  root: string,
  candidate: string,
): Promise<boolean> {
  const { resolve, sep, dirname } = await import("node:path");
  const { realpath, lstat } = await import("node:fs/promises");
  const r = resolve(root),
    c = resolve(candidate);
  if (!c.startsWith(r + sep)) return false;
  try {
    const rr = await realpath(r);
    let p = c,
      nearest = r;
    while (p.startsWith(r + sep)) {
      try {
        if ((await lstat(p)).isSymbolicLink()) return false;
        nearest = p;
      } catch {}
      p = dirname(p);
    }
    const re = await realpath(nearest);
    return re === rr || re.startsWith(rr + sep);
  } catch {
    return false;
  }
}
