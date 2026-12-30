# Devsigner · Beta 3

**Milestone:** 23 December 2026 · **Release record:** 24 December 2026

**Package:** `@toolinko/devsigner@0.0.0-beta.3` · private, unpublished

**Preceding checkpoint:** [Beta 2](BETA-2.md) · `d0452df`

## What changed

Beta 2 let a designer change the image in a frame and explore its presentation.
Beta 3 lets the material itself inform the controls. A font’s declarations
determine which weights and styles the inspector offers. An image can become a
transparent cutout without leaving the composition. Both arrived in
[PR #8](https://github.com/tryskian/devsigner/pull/8) at `0a4481c`.

[PR #9](https://github.com/tryskian/devsigner/pull/9) at `6bd70dd` added
layer notes. The same selection now gives the designer a place to explain why
one version worked better than another.

**Devsigner** is the tool: DevTools
through a designer’s eyes. It runs independently. Its package namespace
doesn’t require an SDK, and this milestone doesn’t reorganize the wider tool
family. The version update aligns the package, dashboard, toolbar and health
response with the existing milestone.

## Decisions in the inspector

### Background removal

Choose **Remove background** on a raster image in Experiment. On loopback
pages, a supported Mac (macOS 14 or later with Swift and Apple Vision) opens
a separate local permission window. Review the source and authorize processing.
If the browser cannot read the selected image, choose a local copy. No image
goes to an external service.

The processor accepts one still PNG, JPEG, WebP, AVIF, GIF or BMP up to 16 MB,
16 megapixels and 8192 pixels per side. It returns a transparent PNG at the
source dimensions, without tightening the crop to the subject.

The preview preserves the frame, crop and filters. **Keep cutout** records one
reversible material change. **Cancel**, changing selection, view or history,
and Exit discard an unkept preview. Export carries the actual PNG, so reopening
the experiment doesn’t require running Vision again.

The [feasibility study](research/DEVSIGNER_BACKGROUND_REMOVAL_EXPLORATION.md)
lost a detached disc in one test. Glass reflections can stay baked into the
image. The [implementation notes](research/DEVSIGNER_BACKGROUND_REMOVAL_IMPLEMENTATION.md)
explain why the designer reviews the mask in context before keeping it.

### Font-aware formatting

The inspector reads the selected block or text range and the frozen page’s
font declarations. A range gets a live weight slider and precise numeric input;
individual weights get a selector. A single gesture creates one undo step.
Style changes preserve the weight where possible. If the chosen style offers
different weights, the inspector selects the nearest declared one and gives
notice. An undeclared italic is not offered as a known face.

The portfolio masthead offered Libre Franklin at 500, 600 and 700. The labels
Medium, Semibold and Bold describe CSS weights. They don’t identify the exact
font file used for every glyph. Where declarations are unavailable, the
inspector identifies the CSS fallback. No installed-font inventory or font
files are collected.

Weight edits update an existing `wght` override. Style changes release explicit
`ital` and `slnt` overrides and preserve unrelated axes. See the
[typography notes](research/DEVSIGNER_FONT_AWARE_TYPOGRAPHY.md).

### Layer notes

Choose **+ Note** beside the selected layer’s heading in Original or Experiment.
The card looks for space beside the subject. Drag its header to move it or
double-click the header to reposition it. **Keep** adds a marker; **Cancel**
discards the unkept text. The Notes drawer finds offscreen notes and hides
markers independently of the rest of the controls.

The marker follows the layer. The note preserves the layer state, geometry,
scroll, view and history position observed when the card opened. A dashed
marker and **Earlier state** flag a difference. Editing the note text leaves
that observation intact. It is not a screenshot or a whole-page restore point.

Undo, Redo and Revert layer affect design edits, not notes. A note can retain
an image even after its replacement operation disappears from history. Delete
requires confirmation. Reset confirms before clearing the active experiment’s
kept notes. See the [layer note record](research/DEVSIGNER_LAYER_NOTIES.md).

## Compatibility and ownership

The release number is independent of the experiment format. The storage key
namespace is unchanged. Compatible version 1 and 2 records remain readable.
Ordinary drafts use version 2; notes or their numbering state use version 3.
A note-only draft is valid. Resume checks the capture and layer baselines.
Open JSON creates a separate draft with fresh asset IDs. Review exports for
private notes and image data before sharing.

DevNotes keeps the live-page notebook. Devsigner keeps the frozen experiment,
including its notes. There is no shared store or automatic handoff. Export
doesn’t approve a design, change source code or verify an implementation.
See the [workflow](research/DEVSIGNER_END_TO_END_WORKFLOW.md),
[architecture](ARCHITECTURE.md) and [backlog](BACKLOG.md).

## Release checks

On 24 December, the package and lockfile, dashboard, loader and health checks
passed. All eight Chrome verifiers passed: `verify`, `verify:images`,
`verify:css`, `verify:export`, `verify:recovery`, `verify:cutout`,
`verify:fonts` and `verify:noties`. The tests used isolated drafts, including
legacy image recovery and independent note imports. The general interaction
check used the established reference page on port 4331. The newer masthead’s
separate positioning issue is recorded in the typography notes.

See the [verification commands](../README.md#verify) for fixture requirements.

## Inspector follow-up · 28 December 2026

Clicking a linked label during text editing now places the caret without
opening the destination inside the frozen frame. Drag the inspector corner
to resize it, or focus the corner and use the arrow keys. In Size, Leading
and Tracking, each arrow step is undoable. Bare numbers in Inline CSS mean
pixels for length properties such as width, but remain unitless for opacity
and line-height. Multi-selection and icon-only collapse remain in the backlog.
