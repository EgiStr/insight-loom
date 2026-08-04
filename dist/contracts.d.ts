export type ResultState =
  | "drafted"
  | "ledger-only"
  | "rejected"
  | "guarded-rejection"
  | "partial-failure"
  | "failure";
export type LineageKind =
  "operation" | "source" | "record" | "artifact" | "memory" | "draft" | "view";
export type SubsystemStatus =
  "succeeded" | "failed" | "skipped" | "not-requested";
export interface LineageReference {
  kind: LineageKind;
  id: string;
  path: string | null;
  operationId: string;
  sourceId: string | null;
}
export interface OperationManifest {
  schemaVersion: "1.0";
  artifactId: string;
  operationId: string;
  createdAt: string;
  completedAt: string | null;
  result: ResultState;
  reasonCode: string;
  retryable: boolean;
  subsystems: Record<
    "normalize" | "ledger" | "compaction" | "memory" | "draft",
    SubsystemStatus
  >;
  lineage: LineageReference[];
  reviewState: "needs-human-review" | "not-applicable";
  publicationState: "not-authorized";
  error?: {
    class: string;
    message: string;
    safeContext: string;
  };
}
export interface RawEvidenceRecord {
  recordType: "raw-evidence";
  derived: false;
  immutable: true;
  schemaVersion: "1.0";
  recordId: string;
  operationId: string;
  sourceId: string;
  fingerprint: string;
  capturedAt: string;
  worktreeId: string;
  sessionId: string | null;
  summary: string;
  changedFiles: string[];
  commands: string[];
  tests: string[];
  errors: string[];
  decisions: string[];
  unresolved: string[];
  qualityOutcome: string;
  qualityReason: string;
  redactionVersion: string;
  contentHash: string;
  lineage: LineageReference[];
  draftArtifactId: string | null;
}
export interface CompactionView {
  recordType: "compaction-view";
  derived: true;
  artifactId: string;
  operationId: string | null;
  sourceRecordIds: string[];
  lineage: LineageReference[];
  viewHash: string;
}
export interface MemoryEntryContract {
  entryId: string;
  operationId: string;
  sourceIds: string[];
  backedBy: LineageReference[];
  kind: string;
  text: string;
  contentHash: string;
  persistenceStatus: SubsystemStatus;
}
export interface DraftMetadataLineage {
  operationId: string;
  sourceIds: string[];
  evidenceRecords: string[];
  lineageVersion: "1.0";
  reviewState: "needs-human-review";
  publicationState: "not-authorized";
  manualReviewRequired: true;
}
export declare function newOperationId(): string;
export declare function contentHash(value: unknown): string;
export declare function canonicalRedacted(value: unknown): string;
export declare function sourceId(payload: unknown, role?: string): string;
export declare function recordId(operationId: string, source: string): string;
export declare function artifactId(
  kind: string,
  operationId: string,
  source?: string,
): string;
export declare function lineage(
  ref: Omit<LineageReference, "sourceId"> & {
    sourceId?: string | null;
  },
): LineageReference;
export declare function hasValidLineage(
  refs: LineageReference[],
  operationId?: string,
): boolean;
export declare function isOperationId(value: unknown): value is string;
