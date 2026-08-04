import {
  mkdir,
  access,
  writeFile,
  rename,
  readdir,
  readFile,
  lstat,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  normalizeEvidence,
  type Evidence,
  type LedgerRecord,
  type QualityStatus,
} from "./types.js";
import {
  contentHash,
  hasValidLineage,
  type RawEvidenceRecord,
  type LineageReference,
  type ResultState,
  type OperationManifest,
  type DraftMetadataLineage,
  artifactId,
  newOperationId,
  recordId,
  sourceId,
  isOperationId,
  lineage,
} from "./contracts.js";
import { redact } from "./privacy.js";
import { isContained, type NormalizedEvidence } from "./types.js";

export function ledgerRoot(worktree: string) {
  return resolve(worktree, "docs", "blog", ".ledger");
}
export function worktreeIdentifier(worktree: string): string {
  return `wt-${contentHash({ worktree })}`;
}
export function rawEvidencePath(worktree: string, fingerprint: string): string {
  return join(ledgerRoot(worktree), "evidence", `${fingerprint}.md`);
}
export function operationManifestPath(
  worktree: string,
  operationId: string,
): string {
  return join(ledgerRoot(worktree), "operations", `${operationId}.json`);
}

export function newManifest(
  operationId: string,
  artifactId: string,
  result: ResultState = "failure",
  reasonCode = "incomplete",
): OperationManifest {
  return {
    schemaVersion: "1.0",
    artifactId,
    operationId,
    createdAt: new Date().toISOString(),
    completedAt: null,
    result,
    reasonCode,
    retryable: result === "failure" || result === "partial-failure",
    subsystems: {
      normalize: "succeeded",
      ledger: "not-requested",
      compaction: "not-requested",
      memory: "not-requested",
      draft: "not-requested",
    },
    lineage: [
      lineage({ kind: "operation", id: operationId, path: null, operationId }),
    ],
    reviewState: "not-applicable",
    publicationState: "not-authorized",
  };
}

export async function writeOperationManifest(
  worktree: string,
  manifest: OperationManifest,
): Promise<string> {
  if (!isOperationId(manifest.operationId))
    throw new Error("invalid operation id");
  const path = operationManifestPath(worktree, manifest.operationId);
  if (!(await isContained(worktree, path)))
    throw new Error("path containment violation");
  if (
    await access(path)
      .then(() => true)
      .catch(() => false)
  ) {
    const existing = await readJsonSafe<OperationManifest>(path);
    if (existing && JSON.stringify(existing) !== JSON.stringify(manifest)) {
      const terminalTransition =
        existing.completedAt !== null &&
        existing.result === "drafted" &&
        manifest.completedAt !== null &&
        manifest.result === "partial-failure";
      if (!terminalTransition)
        throw new Error("operation manifest is immutable");
      return writeJsonAtomic(worktree, path, manifest);
    }
    return path;
  }
  return writeJsonAtomic(worktree, path, manifest);
}

export async function readOperationManifest(
  worktree: string,
  operationId: string,
) {
  const value = await readJsonSafe<OperationManifest>(
    operationManifestPath(worktree, operationId),
  );
  if (!value) return null;
  if (
    value.schemaVersion !== "1.0" ||
    value.operationId !== operationId ||
    value.publicationState !== "not-authorized"
  )
    throw new Error("invalid operation manifest");
  return value;
}

export async function readJsonSafe<T>(path: string): Promise<T | null> {
  const raw = await readFile(path, "utf8").catch(() => null);
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

export async function writeJsonAtomic<T>(
  worktree: string,
  path: string,
  data: T,
): Promise<string> {
  if (!(await isContained(worktree, path)))
    throw new Error("path containment violation");
  const dir = dirname(path);
  await mkdir(dir, { recursive: true });
  const tmp = `${path}.tmp-${Date.now()}`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
  await rename(tmp, path);
  return path;
}

export function assertRawEvidenceRecord(
  value: unknown,
): asserts value is RawEvidenceRecord {
  if (value == null || typeof value !== "object")
    throw new Error("missing raw evidence record");
  const r = value as Record<string, unknown>;
  if (r.recordType !== "raw-evidence")
    throw new Error("unexpected record type");
  if (r.derived !== false) throw new Error("raw evidence must not be derived");
  if (r.immutable !== true) throw new Error("raw evidence must be immutable");
  if (r.schemaVersion !== "1.0") throw new Error("unexpected schema version");
  const lineageRef = Array.isArray(r.lineage)
    ? (r.lineage as LineageReference[])
    : [];
  if (!hasValidLineage(lineageRef)) throw new Error("invalid lineage");
  const opId = typeof r.operationId === "string" ? r.operationId : "";
  if (!isOperationId(opId)) throw new Error("invalid operation id");
  if (typeof r.recordId !== "string" || typeof r.sourceId !== "string")
    throw new Error("missing identifiers");
  if (typeof r.contentHash !== "string" || r.contentHash.length === 0)
    throw new Error("missing content hash");
  if (typeof r.fingerprint !== "string" || r.fingerprint.length === 0)
    throw new Error("missing fingerprint");
  if (typeof r.redactionVersion !== "string" || r.redactionVersion.length === 0)
    throw new Error("missing redaction version");
}

export function computeRawContentHash(record: RawEvidenceRecord): string {
  const { contentHash: _ignored, capturedAt, ...rest } = record;
  const stable = { ...rest, capturedAt: capturedAt ?? record.capturedAt };
  return contentHash(stable);
}

export async function readRawEvidence(
  worktree: string,
): Promise<RawEvidenceRecord[]> {
  const dir = join(ledgerRoot(worktree), "evidence");
  if (!(await isContained(worktree, dir)))
    throw new Error("path containment violation");
  const names = await readdir(dir).catch(() => [] as string[]);
  const records: RawEvidenceRecord[] = [];
  for (const name of names) {
    if (!name.endsWith(".md")) continue;
    const path = join(dir, name);
    const stat = await lstat(path);
    if (!stat.isFile() || !(await isContained(worktree, path)))
      throw new Error("invalid ledger entry");
    const raw = (await readFile(path, "utf8")).replace(/^<!--[^>]*-->\n\n/, "");
    const parsed = JSON.parse(raw) as RawEvidenceRecord;
    assertRawEvidenceRecord(parsed);
    const recomputed = computeRawContentHash(parsed);
    if (recomputed !== parsed.contentHash)
      throw new Error(`ledger hash mismatch: ${name}`);
    if (parsed.fingerprint !== name.slice(0, -3))
      throw new Error(`ledger fingerprint mismatch: ${name}`);
    records.push(parsed);
  }
  return records;
}

export function finalizeRawEvidenceRecord(
  record: Omit<RawEvidenceRecord, "contentHash" | "capturedAt"> & {
    capturedAt?: string;
    contentHash?: string;
  },
): RawEvidenceRecord {
  const capturedAt = record.capturedAt ?? new Date().toISOString();
  const next = { ...record, capturedAt } as RawEvidenceRecord;
  const contentHash = computeRawContentHash(next);
  return { ...next, contentHash, capturedAt };
}

export function newRawEvidenceRecord(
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
} {
  if (!isOperationId(operationId)) throw new Error("invalid operation id");
  if (!hasValidLineage(lineage, operationId))
    throw new Error("invalid lineage");
  return {
    recordType: "raw-evidence",
    derived: false,
    immutable: true,
    schemaVersion: "1.0",
    recordId: recordId(operationId, evidence.id),
    operationId,
    sourceId: sourceId({ fingerprint: evidence.fingerprint }),
    fingerprint: evidence.fingerprint,
    capturedAt: evidence.timestamp,
    worktreeId: worktreeIdentifier(worktree),
    sessionId: evidence.sessionId,
    summary: evidence.summary,
    changedFiles: evidence.changedFiles,
    commands: evidence.commands,
    tests: evidence.tests,
    errors: evidence.errors,
    decisions: evidence.decisions,
    unresolved: evidence.unresolved,
    qualityOutcome,
    qualityReason,
    redactionVersion: "1.0",
    contentHash: "",
    lineage,
    draftArtifactId,
  };
}

export async function writeRawEvidenceRecord(
  worktree: string,
  record: Omit<RawEvidenceRecord, "contentHash" | "capturedAt"> & {
    capturedAt?: string;
    contentHash?: string;
  },
): Promise<string> {
  const finalized = finalizeRawEvidenceRecord(record);
  const path = rawEvidencePath(worktree, finalized.fingerprint);
  if (
    await access(path)
      .then(() => true)
      .catch(() => false)
  )
    throw new Error("raw evidence already exists");
  const tmp = `${path}.tmp`;
  const payload = `<!-- raw evidence; append-only -->\n\n${JSON.stringify(finalized, null, 2)}\n`;
  if (!(await isContained(worktree, path)))
    throw new Error("path containment violation");
  const dir = join(ledgerRoot(worktree), "evidence");
  if (!(await isContained(worktree, dir)))
    throw new Error("path containment violation");
  await mkdir(dir, { recursive: true });
  await writeFile(tmp, payload, { flag: "wx" });
  await rename(tmp, path);
  return path;
}

export async function writeLedger(
  worktree: string,
  e: Evidence,
  status: LedgerRecord["qualityGateStatus"],
  reason: string,
  draftPath: string | null = null,
) {
  const n = normalizeEvidence(e, worktree);
  const root = ledgerRoot(worktree),
    dir = join(root, "evidence");
  if (!(await isContained(worktree, dir)))
    throw new Error("path containment violation");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `${n.fingerprint}.md`);
  if (
    await access(path)
      .then(() => true)
      .catch(() => false)
  )
    return path;
  const record = {
    ...n,
    qualityGateStatus: status,
    qualityReason: reason,
    draftPath,
    derivedFrom: [],
  } satisfies LedgerRecord;
  const tmp = `${path}.tmp`;
  await writeFile(
    tmp,
    `<!-- raw evidence; append-only -->\n\n${redact(JSON.stringify(record, null, 2))}\n`,
    { flag: "wx" },
  );
  await rename(tmp, path);
  return path;
}
export async function linkDraft(
  worktree: string,
  fingerprint: string,
  draftPath: string,
) {
  const dir = join(ledgerRoot(worktree), "events");
  if (
    !(await isContained(worktree, dir)) ||
    !(await isContained(worktree, draftPath))
  )
    throw new Error("path containment violation");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `${fingerprint}-${Date.now()}.json`);
  await writeFile(
    path,
    JSON.stringify({
      type: "draft-linked",
      fingerprint,
      draftPath: redact(draftPath),
      timestamp: new Date().toISOString(),
    }) + "\n",
    { flag: "wx" },
  );
  return path;
}

export async function readLedger(worktree: string) {
  const dir = join(ledgerRoot(worktree), "evidence");
  if (!(await isContained(worktree, dir)))
    throw new Error("path containment violation");
  const names = await readdir(dir).catch(() => []);
  const records: LedgerRecord[] = [];
  for (const name of names) {
    if (!name.endsWith(".md")) continue;
    const path = join(dir, name);
    const stat = await lstat(path);
    if (!stat.isFile() || !(await isContained(worktree, path)))
      throw new Error("invalid ledger entry");
    let record: LedgerRecord;
    try {
      record = JSON.parse(
        (await readFile(path, "utf8")).replace(/^<!--[^>]*-->\n\n/, ""),
      ) as LedgerRecord;
    } catch (error) {
      throw new SyntaxError(`malformed ledger record: ${name}`);
    }
    if (
      !/^[a-f0-9]{16}\.md$/.test(name) ||
      record.fingerprint !== name.slice(0, -3)
    )
      throw new Error(`ledger fingerprint mismatch: ${name}`);
    records.push(record);
  }
  return records;
}
