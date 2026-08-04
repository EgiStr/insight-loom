---
name: ledger-reference
description: Reference for the append-only ledger and immutable linkage events. Use when writing or inspecting raw evidence records.
---

# Ledger Reference

## Rule

Ledger evidence is append-only and immutable once written.

## Invariant

A ledger record must include operation identity, source identity, content hashing, and redacted payload. Fingerprint-mismatched, malformed, symlinked, or non-regular entries must be treated as unsafe and rejected rather than silently skipped.
