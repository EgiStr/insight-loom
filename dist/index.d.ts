import { type Evidence, type DraftConfig } from "./types.js";
export type { Evidence, DraftConfig } from "./types.js";
export { redact } from "./privacy.js";
export { fingerprint, qualify, isContained } from "./types.js";
export { classifyQuality } from "./types.js";
export declare function writeAtomic(
  worktree: string,
  e: Evidence,
  config?: DraftConfig,
): Promise<string | null>;
export interface IdleEvent {
  type?: unknown;
  session?: unknown;
  worktree?: unknown;
  [key: string]: unknown;
}
export declare function createPlugin(config?: DraftConfig): {
  "session.idle": (event: IdleEvent) => Promise<string | null>;
  compact: (
    worktree: string,
    sessionId?: string,
  ) => Promise<import("./compaction.js").CompactionResult>;
};
