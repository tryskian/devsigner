# Architecture

Updated: 24 December 2026
Status: [DEVsigner Beta 3 · DevToolkit](BETA-3.md)

For the engineering rationale, state transitions and evidence limits, see the
[system design](research/DEVSIGNER_SYSTEM_DESIGN.md).

## Kernel

Devsigner is a local overlay that freezes one rendered viewport into an
editable layered frame. The live page stays untouched underneath.

```mermaid
flowchart LR
    Page[Live page] -->|Freeze viewport| Frame[Layered frozen frame]
    Frame --> Original[Immutable Original]
    Frame --> Idea[Editable Experiment]
    Idea -->|Move resize format replace image| Idea
    Idea -->|Reset| Original
    Idea -->|Future: accept| Target[Implementation target]
    Target --> Beable[Coding agent]
    Beable --> Binareyes[Visual verification]
```

## Runtime

The loopback server exposes:

- `/`: dashboard and bookmarklet;
- `/health`: service identity;
- `/devsigner.js`: injected frozen-canvas runtime.

On supported macOS hosts the separate `/cutout` surface offers local raster
foreground removal for loopback development pages. The `/cutout/capability`
GET is cross-origin readable; the local permission window and one-use token
are not. A confirmed, same-origin POST accepts bounded raster bytes and calls
a local Vision worker through stdin/stdout. The service does not accept source
URLs, filesystem paths, arbitrary commands or cloud uploads. A temporary PNG
preview is not part of history; Keep commits one `remove-background` operation
using the existing replacement asset store, while cancellation or a state
change restores the preceding material. Other environments retain normal image
replacement.

The runtime clones the current document into a script-free same-origin iframe,
pauses CSS animation and transitions, indexes meaningful visible elements and
places all controls outside the frozen frame in a Shadow DOM overlay. The
toolbar and inspector move independently and can be hidden without changing
the frame. When the toolbar is hidden, the recovery controls retain an explicit
Exit action using the same saved-draft-preserving exit path as the toolbar
button. A cancellable hold gates the visible Exit buttons without changing
the experiment or its history. The inspector reads computed CSS and records inline CSS changes as
reversible operations. Selecting an image reveals replacement and presentation
controls within the same inspector. Explicit image crop mode separates interior
panning from frame movement; grayscale, brightness and contrast edit the image's
computed CSS filter chain with reversible before/after style operations.

The typography inspector reads the CSS family, weight and style in context and
the declared face descriptors exposed by the frozen document's `FontFaceSet`.
It distinguishes verified declarations from unverified installed-face fallback.
The range slider holds a provisional before/after text state outside committed
history; finishing a weight adjustment records one ordinary `format-text` or
`format-inline-text` operation. Inline formatting remains within the authored
text layer, including ranges that cross existing inline markup. It does not
request local font inventory permissions or copy font files into exports.

Inspector disclosure preferences live separately in the origin's
`devsigner:inspector-sections:v1` localStorage entry. Collapsing sections does
not change the selected layer, the saved draft or operation history. Experiments
and declarations have bounded scroll areas when expanded.

## Current state

```text
Original frame
    immutable layer states

Experiment
    ordered semantic operations
    history cursor
    referenced replacement image assets
    selected layer
    independent layer notes and their observed context
```

Every operation records complete before and after layer state. Original replays
zero operations. Experiment replays operations through the history cursor.
Devsigner serializes the history, cursor, and affected-layer baselines to a
versioned JSON record in the page origin's `localStorage`, keyed by URL and
capture viewport. Replacement image files live in an origin-local IndexedDB
store; operations reference their asset IDs rather than temporary blob URLs.
Version 1 records can still be read when their captured layers match.
Drafts with notes or their numbering state use version 3 with a separate note collection and
monotonic note numbering; existing version 1/2 records remain readable. A note
references its captured layer baseline, its original observed layer state and
geometry, view, scroll and history position. Notes do not consume Undo/Redo
slots. The pin follows the current layer, while the recorded context and image
asset remain immutable; the UI distinguishes earlier observations. A note-only
experiment is a valid saved draft and export. Assets referenced by either
history or note context are preserved, including after a history branch or
per-layer revert. This is a local experiment annotation, not a direct change
to the DevNotes notebook or a full-frame historical receipt.

The Experiments panel discovers other records for the exact page URL without
changing them. Explicit recovery opens a fixed-size iframe at the recorded
capture dimensions and scales its display to fit the current browser. Selection
chrome and outer-frame drag/resize coordinates map back to the capture's CSS
pixels. The actual browser pixel ratio must match the stored capture.

Open JSON validates the exported capture, checks original layer identity and
baseline, verifies replacement binaries, and opens a separately keyed draft.
Imported replacement assets receive fresh IDs; neither a prior working draft
nor the downloaded file is overwritten. Asset cleanup protects references in
all saved drafts on the origin. Named immutable snapshots are not yet part of
this model.

Restore compares layer paths and originals and resolves referenced replacement
images before replay. An incompatible draft or missing replacement is preserved
with a warning. A tab that detects a draft changed elsewhere stops autosaving
rather than overwriting the observed change. **Export JSON** in the inspector
and `window.__devsigner.exportJSON()` include available replacement image bytes
alongside operations and kept notes. An explicit folder selection can connect the
inspector to `.devsigner/exports/` inside a trusted local website's project.
The browser remembers only that subfolder handle, per origin, in a separate
IndexedDB settings store. A request to export writes a unique dated JSON file
there when permission is granted, otherwise the independent download option is
available. The export drawer enumerates only dated Devsigner files within the
linked output handle and can download a selected file without reserializing it.
The folder label and save confirmation open the same drawer; neither exposes or
assumes an absolute filesystem path. The loopback server neither stores the
draft nor receives filesystem paths or writes exports.

## Layer selection

Authored text blocks remain whole layers even when their markup contains inline
word or phrase spans. A text range inside an editable text layer may receive
inline formatting without promoting individual words into canvas objects.

Rendered `img` layers remain selectable inside links and text-containing
elements. Mixed image/text containers retain style controls but not whole-copy
editing, so an HTML replacement cannot destroy separately indexed image nodes.
An image layer captures original `src`, `srcset`, `sizes`, and responsive
`picture` source attributes. Replacement keeps the rendered box; presentation
and geometry remain separate reversible edits.

Ancestors and descendants are excluded from each other's alignment candidates.

## Source boundary

The injected runtime adds and removes only the top-level Devsigner host in the
live document. All editing occurs in the frozen iframe clone. Exit removes the
host and leaves the source page unchanged. Explicit project exports write only
the dated review artifacts to the selected export subfolder; they do not edit
source files. DevNotes Beta 3 remains the
incubation proof; future frozen-canvas changes belong here.

## Shared review workflow (proposed, 19 December 2026)

A common entry point could expose Notes (DevNotes) and Design (Devsigner)
without merging their runtimes, stores or repositories. The reviewer could
start with a live-page observation, switch to a reversible frozen experiment,
then attach a deliberately selected experiment to the original note for a
separate implementation handoff. A saved trial or exported file is not an
acceptance decision. Shared launching, mode switching and note-to-experiment
references remain research directions, not Beta 3 features.

## Future package surface

DEVsigner runs independently. Its private package name is not an SDK dependency.
The package may eventually expose:

```ts
freezePage(options)
createIdea(frame)
exportAcceptedTarget(idea)
```

These are directional names, not a stable API contract.
