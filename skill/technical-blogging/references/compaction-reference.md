---
name: compaction-reference
description: Reference for derived compaction views and atomic containment rules. Use when regenerating or reviewing a session summary view.
---

# Compaction Reference

## Rule

Compaction produces a replaceable derived view, never raw evidence.

## Invariant

Same valid inputs must yield a deterministic output. Regeneration must be atomic within the views directory. Missing, corrupt, or redaction-invalid sources must be reported rather than omitted. Raw records must remain byte-identical.
