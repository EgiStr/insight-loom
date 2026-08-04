import { createHash, randomUUID } from "node:crypto";
import { redact } from "./privacy.js";
export function newOperationId() {
  return randomUUID();
}
export function contentHash(value) {
  return createHash("sha256").update(canonicalRedacted(value)).digest("hex");
}
export function canonicalRedacted(value) {
  return JSON.stringify(redactValue(value));
}
function redactValue(value) {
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
export function sourceId(payload, role = "evidence") {
  return `src-${contentHash({ role, payload }).slice(0, 24)}`;
}
export function recordId(operationId, source) {
  return `record-${contentHash({ operationId, source }).slice(0, 24)}`;
}
export function artifactId(kind, operationId, source = "") {
  return `${kind}-${contentHash({ kind, operationId, source }).slice(0, 24)}`;
}
export function lineage(ref) {
  return { ...ref, sourceId: ref.sourceId ?? null };
}
export function hasValidLineage(refs, operationId) {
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
export function isOperationId(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}
