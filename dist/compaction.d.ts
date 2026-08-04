export interface CompactionResult {
  status: "unchanged" | "regenerated" | "empty" | "failure" | "skipped";
  path: string;
  viewHash: string;
  corruptSources: string[];
  reason?: string;
}
export declare function compactPath(
  worktree: string,
  sessionId?: string,
): string;
export declare function compact(
  worktree: string,
  sessionId?: string,
): Promise<CompactionResult>;
