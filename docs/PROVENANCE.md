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

The source conversation is preserved in a private research archive.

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

Devsigner owns frozen frames, editable layers, experiment notes, operations and the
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

## Beta 2 image-layer milestone

On 19 December 2026, image replacement and crop controls were implemented in
Devsigner's own runtime following Krystian's proposal to edit and replace images
on the frozen page. The trial extends the existing layer/history model rather
than introducing another editing surface. Image selection, reversible
replacement and presentation, local image assets, and JSON handoff are verified
by `scripts/verify-image-edits.mjs`; the existing browser verifier also passed.

The local reference-page trial was reviewed successfully, and Krystian selected
Beta 2 as the next milestone. The source conversation is preserved privately as
Toolinko transcript record 13; the
public-facing implementation boundary is recorded in [Beta 2](BETA-2.md) and
the [system design](research/DEVSIGNER_SYSTEM_DESIGN.md). The preceding
[Beta 1](BETA-1.md) checkpoint remains recorded separately. Beta 2 is a source
milestone for the locally run tool; the npm package remains unpublished.

## Beta 3 · DevToolkit

On 23 December 2026, [PR #8](https://github.com/tryskian/devsigner/pull/8)
(`0a4481c`) brought local cutouts and font-aware formatting into the inspector.
These material-aware controls define Beta 3. Krystian tried the cutout on
fluted glass and the SoundStudio device. The typography review used the
portfolio masthead’s declared Libre Franklin weights.

[PR #9](https://github.com/tryskian/devsigner/pull/9) (`6bd70dd`) followed
with notes on selected layers. The familiar DevNotes card interaction now
works inside an experiment without moving the live notebook into DEVsigner.

On 24 December the [Beta 3 record](BETA-3.md), package and local interface
were aligned with the milestone. DevToolkit names this edition of DEVsigner.
The DevNotes Beta 3 incubation proof remains a separate historical record.

## Beta 3 follow-up

The standalone workbench returned to the Devsigner name. On 28 December,
editing the linked Research label exposed a gap in the frozen canvas: a click
could open the linked page inside the frame. The editor now blocks navigation
while preserving caret placement and selection. The same pass added inspector
resizing, keyboard steps for type measurements and pixel defaults for lengths.
See the [Beta 3 record](BETA-3.md) and [backlog](BACKLOG.md).
