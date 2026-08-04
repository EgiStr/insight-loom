import { access, mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { compact } from "./compaction.js";
import { normalizeIdleEvent } from "./opencode-adapter.js";

import {
  writeLedger,
  linkDraft,
  readLedger,
  newRawEvidenceRecord,
  writeRawEvidenceRecord,
  newManifest,
  writeOperationManifest,
} from "./ledger.js";
import {
  newOperationId,
  artifactId,
  lineage,
  type LineageReference,
  type OperationManifest,
  type ResultState,
  type SubsystemStatus,
} from "./contracts.js";
import { memoryEntryHash, persistMemory, type MemoryEntry } from "./memory.js";
import {
  frontmatter,
  isContained,
  normalizeEvidence,
  classifyQuality,
  type Evidence,
  type DraftConfig,
} from "./types.js";
export type { Evidence, DraftConfig } from "./types.js";
export { redact } from "./privacy.js";
export { fingerprint, qualify, isContained } from "./types.js";
export { classifyQuality } from "./types.js";
export async function writeAtomic(
  worktree: string,
  e: Evidence,
  config: DraftConfig = {},
) {
  const observe = config.observe ?? (() => undefined);
  const emit = (type: string, fields: Record<string, unknown> = {}) => {
    try {
      observe({ type, ...fields } as import("./types.js").ObservabilityEvent);
    } catch {
      // Observability is isolated from lifecycle result semantics.
    }
  };
  const disabledPath = join(
    worktree,
    "docs",
    "blog",
    ".ledger",
    "lifecycle-disabled",
  );
  if (
    config.enabled !== true ||
    config.dryRun ||
    (await access(disabledPath)
      .then(() => true)
      .catch(() => false))
  ) {
    emit("operation", {
      reason: config.dryRun ? "dry-run" : "disabled",
      dryRun: config.dryRun === true,
    });
    return null;
  }
  const result = classifyQuality(
    e,
    config.minSignals ??
      Number((config.env ?? process.env).OPENCODE_TECH_BLOG_MIN_SIGNALS ?? 2),
  );
  const n = normalizeEvidence(e, worktree, config.now);
  const operationId = newOperationId();
  emit("operation", { operationId, reason: "accepted" });
  const baseManifest = newManifest(
    operationId,
    artifactId("draft", operationId),
    "failure",
    "incomplete",
  );
  const lineageRef: LineageReference = lineage({
    kind: "source",
    id: n.id,
    path: null,
    operationId,
    sourceId: n.id,
  });
  const baseRawRecord = newRawEvidenceRecord(
    operationId,
    worktree,
    n,
    result.status,
    result.reason,
    null,
    [lineageRef],
  );
  let ledgerResult: {
    ledgerPath: string | null;
    manifest: OperationManifest;
    rawRecordPath: string | null;
    result: ResultState;
    reason: string;
  };
  try {
    const ledgerPath = await writeLedger(
      worktree,
      e,
      result.status,
      result.reason,
    );
    const draftArtifact = artifactId("draft", operationId, ledgerPath);
    const rawRecord = {
      ...baseRawRecord,
      draftArtifactId: draftArtifact,
    };
    const rawRecordPath = await writeRawEvidenceRecord(worktree, rawRecord);
    const manifest: OperationManifest = {
      ...baseManifest,
      artifactId: draftArtifact,
      result:
        result.status === "draft"
          ? "drafted"
          : result.status === "ledgerOnly"
            ? "ledger-only"
            : "rejected",
      reasonCode: result.reason,
      completedAt: new Date().toISOString(),
      subsystems: {
        ...baseManifest.subsystems,
        normalize: "succeeded",
        ledger: "succeeded",
      },
      lineage: [
        lineage({
          kind: "operation",
          id: operationId,
          path: null,
          operationId,
        }),
        lineage({
          kind: "record",
          id: n.fingerprint,
          path: ledgerPath,
          operationId,
          sourceId: n.id,
        }),
        lineage({
          kind: "source",
          id: n.id,
          path: rawRecordPath,
          operationId,
          sourceId: n.id,
        }),
        lineage({
          kind: "artifact",
          id: draftArtifact,
          path: null,
          operationId,
          sourceId: n.id,
        }),
      ],
      reviewState: "needs-human-review",
    };
    await writeOperationManifest(worktree, manifest);
    ledgerResult = {
      ledgerPath,
      manifest,
      rawRecordPath,
      result:
        result.status === "draft"
          ? "drafted"
          : result.status === "ledgerOnly"
            ? "ledger-only"
            : "rejected",
      reason: result.reason,
    };
  } catch (err) {
    if (result.status !== "draft") throw err;
    ledgerResult = {
      ledgerPath: null,
      manifest: {
        ...baseManifest,
        result: "partial-failure",
        reasonCode: "ledger-failure",
        completedAt: new Date().toISOString(),
        error: {
          class: "LedgerWriteFailure",
          message: String(err),
          safeContext: "raw evidence or ledger write failed before draft",
        },
      },
      rawRecordPath: null,
      result: "partial-failure",
      reason: "ledger-failure",
    };
    emit("ledger", { reason: ledgerResult.reason });
    await writeOperationManifest(worktree, ledgerResult.manifest).catch(
      () => undefined,
    );
  }
  if (result.status !== "draft") {
    emit("guard", { reason: result.reason });
    return null;
  }
  const dir = resolve(worktree, "docs", "blog"),
    path = join(dir, `draft-${n.fingerprint}.md`);
  if (
    !(await isContained(worktree, dir)) ||
    !(await isContained(worktree, path))
  )
    throw new Error("path containment violation");
  await mkdir(dir, { recursive: true });
  if (
    await access(path)
      .then(() => true)
      .catch(() => false)
  )
    return null;
  const content =
    frontmatter(
      e,
      n.fingerprint,
      config.now,
      ledgerResult.ledgerPath
        ? `.ledger/evidence/${n.fingerprint}.md`
        : undefined,
    ) +
    `# Evidence-backed draft\n\n${n.summary}\n\n## Verification\n${n.tests.map((x) => `- ${x}`).join("\n")}\n`;
  try {
    await writeFile(path + ".tmp", content, { flag: "wx" });
    await rename(path + ".tmp", path);
    if (ledgerResult.ledgerPath) await linkDraft(worktree, n.fingerprint, path);
    await writeOperationManifest(worktree, {
      ...ledgerResult.manifest,
      subsystems: {
        ...ledgerResult.manifest.subsystems,
        draft: "succeeded",
      },
    }).catch(() => undefined);
    if (config.memory?.optIn) {
      const memoryEntries: MemoryEntry[] = [
        {
          entryId: n.fingerprint,
          operationId,
          sourceIds: [n.id],
          kind: "draft",
          text: n.summary,
          createdAt: n.timestamp,
          updatedAt: n.timestamp,
          backedBy: ledgerResult.ledgerPath
            ? [
                lineage({
                  kind: "record",
                  id: n.fingerprint,
                  path: ledgerResult.ledgerPath,
                  operationId,
                  sourceId: n.id,
                }),
              ]
            : [],
          contentHash: "",
          persistenceStatus: "not-requested",
        },
      ];
      const memoryResult = await persistMemory(
        worktree,
        memoryEntries,
        config.memory,
      );
      emit("memory", {
        reason: memoryResult?.persistenceStatus ?? "not-requested",
      });
      if (memoryResult?.persistenceStatus === "failed") {
        const failureManifest: OperationManifest = {
          ...ledgerResult.manifest,
          result: "partial-failure",
          reasonCode: "memory-failure",
          completedAt: new Date().toISOString(),
          subsystems: {
            ...ledgerResult.manifest.subsystems,
            draft: "succeeded",
            memory: "failed",
          },
          error: {
            class: "MemoryPersistenceFailure",
            message: "requested memory persistence failed",
            safeContext: "draft and ledger preserved; memory was not persisted",
          },
        };
        await writeOperationManifest(worktree, failureManifest);
        return path;
      }
    }
    emit("draft", { reason: result.reason, dryRun: false });
    return path;
  } catch (err) {
    await import("node:fs/promises").then((fs) =>
      fs.rm(path + ".tmp", { force: true }),
    );
    if (ledgerResult.manifest.result === "drafted") {
      const failureManifest: OperationManifest = {
        ...ledgerResult.manifest,
        result: "partial-failure",
        reasonCode: "draft-failure",
        completedAt: new Date().toISOString(),
        subsystems: {
          ...ledgerResult.manifest.subsystems,
          draft: "failed",
        },
        error: {
          class: "DraftWriteFailure",
          message: String(err),
          safeContext: "draft write failed after ledger success",
        },
      };
      await writeOperationManifest(worktree, failureManifest).catch(
        () => undefined,
      );
    }
    throw err;
  }
}
export interface IdleEvent {
  type?: unknown;
  session?: unknown;
  worktree?: unknown;
  [key: string]: unknown;
}
export function createPlugin(config: DraftConfig = {}) {
  const seen = new Set<string>();
  return {
    "session.idle": async (event: IdleEvent) => {
      const normalizedEvent = normalizeIdleEvent(event);
      const raw =
        normalizedEvent.session && typeof normalizedEvent.session === "object"
          ? normalizedEvent.session
          : normalizedEvent;
      const e = raw as Evidence;
      const worktree =
        typeof normalizedEvent.worktree === "string"
          ? normalizedEvent.worktree
          : process.cwd();
      if (!e || typeof e !== "object") return null;
      const id = normalizeEvidence(e, worktree).fingerprint;
      if (seen.has(id)) return null;
      seen.add(id);
      return writeAtomic(worktree, e, config);
    },
    compact: async (worktree: string, sessionId?: string) =>
      compact(worktree, sessionId),
  };
}
