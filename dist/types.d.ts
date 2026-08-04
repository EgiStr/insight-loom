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
export declare function normalizeEvidence(
  input: Evidence,
  worktree: string,
  now?: Date,
): NormalizedEvidence;
export declare function fingerprint(e: Evidence): string;
export declare function qualify(e: Evidence, minSignals?: number): boolean;
export declare function frontmatter(
  e: Evidence,
  id: string,
  now?: Date,
  evidencePath?: string,
): string;
export declare function classifyQuality(
  e: Evidence,
  minSignals?: number,
): {
  status: QualityStatus;
  reason: string;
};
export declare function isContained(
  root: string,
  candidate: string,
): Promise<boolean>;
