# Provenance

Date: 8 October 2026

## Source

Devsigner was discovered during development of DevNotes. The successful proof
was implemented additively as DevNotes Beta 3 while DevNotes Beta 2 remained
the stable annotation notebook.

The source proof came from:

- `tryskian/devnotes` commit `c354db5`: frozen layered canvas;
- `tryskian/devnotes` commit `304876a`: whole text blocks, formatting and
  alignment guides;
- `tryskian/devnotes` commit `f8c21fa`: inline text-range formatting.

The accepted concept is documented in DevNotes at
`docs/architecture/FROZEN_LAYERED_SNAPSHOT.md`.

The source conversation is preserved privately in Polinko under the record
`devnotes_frozen_layered_snapshot_direct_manipulation_2026-10-08`.

## Extraction

The initial Devsigner runtime was extracted from the verified DevNotes Beta 3
proof rather than rewritten from a summary.

Extraction changes:

- renamed the runtime global to `window.__devsigner`;
- renamed DOM IDs and data attributes to `devsigner`;
- removed DevNotes Beta 2 visibility coupling;
- moved the service from port `4347` to `4349`;
- renamed the verifier and environment variables;
- added an independent server, dashboard, launcher, tests and package identity;
- retained the verified direct-manipulation behaviour.

## Ownership boundary

DevNotes owns live-page annotations, notes, replies, notebook snapshots and
visual receipts.

Devsigner owns frozen frames, editable layers, experimental operations and the
eventual accepted-target artifact.

The two tools may later exchange explicit handoff records. Neither tool should
read or mutate the other's private state directly.

## Beta 1 continuation

On 13 December 2026, the later frozen-canvas improvements in DevNotes' retained
Beta 3 proof were brought into Devsigner as Beta 1. The source was
`tryskian/devnotes`' `public/beta3.js` at commit `f270756` (unchanged in the
clean notebook worktree at `49d5136`). The port retained the working layer and
history model, draggable and hideable controls, inline CSS inspector, type
steps, and frozen-page cursor repair. It replaced Beta 3 identifiers and
removed DevNotes Beta 2 visibility coupling. Devsigner's own server, loader,
runtime and verification remain the active product path; DevNotes retains its
incubation record.
