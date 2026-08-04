---
name: draft-template
description: Reference for the evidence-backed draft boundary. Use when creating or reviewing a draft so that approval/publication metadata remains correct.
---

# Draft Template

## Required metadata

Every draft must include:

- operation source lineage
- `reviewState: needs-human-review`
- `publicationState: not-authorized`
- `manualReviewRequired: true`
- at least one upstream evidence reference

## Forbidden metadata

No draft may contain:

- publish URLs
- publish commands
- authorization tokens
- claims of approval
