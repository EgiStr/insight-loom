import { type Evidence, type LedgerRecord } from "./types.js";
import {
  type RawEvidenceRecord,
  type LineageReference,
  type ResultState,
  type OperationManifest,
} from "./contracts.js";
import { type NormalizedEvidence } from "./types.js";
export declare function ledgerRoot(worktree: string): string;
export declare function worktreeIdentifier(worktree: string): string;
export declare function rawEvidencePath(
  worktree: string,
  fingerprint: string,
): string;
export declare function operationManifestPath(
  worktree: string,
  operationId: string,
): string;
export declare function newManifest(
  operationId: string,
  artifactId: string,
  result?: ResultState,
  reasonCode?: string,
): OperationManifest;
export declare function writeOperationManifest(
  worktree: string,
  manifest: OperationManifest,
): Promise<string>;
export declare function readOperationManifest(
  worktree: string,
  operationId: string,
): Promise<OperationManifest | null>;
export declare function readJsonSafe<T>(path: string): Promise<T | null>;
export declare function writeJsonAtomic<T>(
  worktree: string,
  path: string,
  data: T,
): Promise<string>;
export declare function assertRawEvidenceRecord(
  value: unknown,
): asserts value is RawEvidenceRecord;
export declare function computeRawContentHash(
  record: RawEvidenceRecord,
): string;
export declare function readRawEvidence(
  worktree: string,
): Promise<RawEvidenceRecord[]>;
export declare function finalizeRawEvidenceRecord(
  record: Omit<RawEvidenceRecord, "contentHash" | "capturedAt"> & {
    capturedAt?: string;
    contentHash?: string;
  },
): RawEvidenceRecord;
export declare function newRawEvidenceRecord(
  operationId: string,
  worktree: string,
  evidence: NormalizedEvidence,
  qualityOutcome: string,
  qualityReason: string,
  draftArtifactId: string | null,
  lineage: LineageReference[],
): Omit<RawEvidenceRecord, "contentHash" | "capturedAt"> & {
  capturedAt?: string;
  contentHash?: string;
};
export declare function writeRawEvidenceRecord(
  worktree: string,
  record: Omit<RawEvidenceRecord, "contentHash" | "capturedAt"> & {
    capturedAt?: string;
    contentHash?: string;
  },
): Promise<string>;
export declare function writeLedger(
  worktree: string,
  e: Evidence,
  status: LedgerRecord["qualityGateStatus"],
  reason: string,
  draftPath?: string | null,
): Promise<string>;
export declare function linkDraft(
  worktree: string,
  fingerprint: string,
  draftPath: string,
): Promise<string>;
export declare function readLedger(worktree: string): Promise<LedgerRecord[]>;
