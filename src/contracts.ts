import { createHash, randomUUID } from "node:crypto";
import { redact } from "./privacy.js";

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
  error?: { class: string; message: string; safeContext: string };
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

export function newOperationId(): string {
  return randomUUID();
}
export function contentHash(value: unknown): string {
  return createHash("sha256").update(canonicalRedacted(value)).digest("hex");
}
export function canonicalRedacted(value: unknown): string {
  return JSON.stringify(redactValue(value));
}
function redactValue(value: unknown): unknown {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(redactValue);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, redactValue(v)]),
    );
  return value;
}
export function sourceId(payload: unknown, role = "evidence"): string {
  return `src-${contentHash({ role, payload }).slice(0, 24)}`;
}
export function recordId(operationId: string, source: string): string {
  return `record-${contentHash({ operationId, source }).slice(0, 24)}`;
}
export function artifactId(
  kind: string,
  operationId: string,
  source = "",
): string {
  return `${kind}-${contentHash({ kind, operationId, source }).slice(0, 24)}`;
}
export function lineage(
  ref: Omit<LineageReference, "sourceId"> & { sourceId?: string | null },
): LineageReference {
  return { ...ref, sourceId: ref.sourceId ?? null };
}
export function hasValidLineage(
  refs: LineageReference[],
  operationId?: string,
): boolean {
  return (
    refs.length > 0 &&
    refs.every((r) =>
      Boolean(
        r.kind &&
        r.id &&
        r.operationId &&
        (!operationId || r.operationId === operationId),
      ),
    )
  );
}
export function isOperationId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}
