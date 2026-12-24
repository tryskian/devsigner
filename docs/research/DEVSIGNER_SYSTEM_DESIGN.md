<!-- @format -->

# Devsigner System Design

| Field | Value |
| --- | --- |
| Document type | Technical design document |
| Status | Research-grounded design record, updated for Beta 3 · DevToolkit, 24 December 2026 |
| Scope | Rendered-page capture, layer identity, reversible editing, image assets, persistence and handoff |
| Normative level | Describes current behaviour and identifies candidate invariants; not a new public API contract |
| Owns | The model that connects a visual experiment to its baseline and its recorded operations |

## 1. Design problem

The question is whether a visual change works on this page, not yet how to ship
it. Asking a collaborator to edit source for every trial couples those two
decisions. A screenshot separates them but loses the ability to manipulate
recognizable objects. Devsigner uses the rendered page as the starting point for
an editable copy, so the reviewer can try a change before deciding what should
become implementation work.

The [founding workflow](DEVSIGNER_FOUNDING_WORKFLOW.md) records how Krystian
specified that medium. The [end-to-end workflow](DEVSIGNER_END_TO_END_WORKFLOW.md)
records how it is used. This document explains the machinery and the limits.

## 2. System boundary

```mermaid
flowchart LR
    SERVER["Loopback dashboard and loader"] --> RUNTIME["Devsigner runtime in the page tab"]
    LIVE["Live page and capture context"] --> RUNTIME
    RUNTIME --> FRAME["Script-free editor iframe"]
    RUNTIME --> CHROME["Toolbar, inspector and selection UI"]
    HUMAN["Reviewer: try, compare, decide"] <--> CHROME
    CHROME --> HISTORY["Layer operations and history cursor"]
    CHROME --> NOTES["Layer notes and observed state"]
    NOTES --> STORE
    NOTES --> ASSETS
    NOTES --> FILE
    NOTES --> PROJECT
    HISTORY --> FRAME
    HISTORY --> STORE["Browser-local JSON draft"]
    HISTORY --> ASSETS["Local replacement image store"]
    ASSETS --> FRAME
    HISTORY --> FILE["Explicit JSON download"]
    ASSETS --> FILE
    HISTORY --> PROJECT["Explicit dated project export"]
    ASSETS --> PROJECT
```

| Responsibility | Owns | Does not own |
| --- | --- | --- |
| Live page | The rendered material and its source context | Devsigner layer edits or review decisions |
| Loopback service | The dashboard, bookmarklet, runtime script, health identity and authorized local cutout processing | Draft storage or page-source writes |
| Browser runtime | The clone, layer baselines, operation history, layer notes, local replacement assets, replay and export | Source-code implementation or aesthetic judgement |
| Reviewer | What to try, whether it works and what is worth communicating | A requirement to specify CSS or source edits before experimenting |
| Implementer | A separate change in the site's source, if requested | A requirement to reproduce the experiment by applying its inline styles verbatim |

DevNotes is outside this state boundary. Its notebook holds observations about
a live page. Devsigner holds trials on a copy and does not read, update or clear
that notebook.

## 3. Capture and layer identity

1. Capture the page URL, viewport width and height, device pixel ratio, and
   starting scroll position. The scroll position is used to open the clone at
   the same place; it is not a restoration key. Notes separately record scroll
   at observation time.
2. Clone the document, remove script elements and existing tool hosts from the
   copy, and resolve relative resources against the page URL. Mount the copy in
   a same-origin sandboxed iframe without script permission. Devsigner runs the
   editor from the parent; the clone doesn't run the site's scripts. Editor
   controls sit outside the iframe in the overlay's shadow root.
3. Suppress CSS animations and transitions in the clone and restore a usable
   editor cursor. After fonts are ready, position the frame and index meaningful
   rendered elements. A layout that relied on a custom cursor script is one
   example of why the clone needs an editor presentation policy of its own.
4. Assign each layer a capture-local ID, a source identity derived from the
   element ID or tag/classes, and a path of child indexes. Record its baseline
   inline style, inner HTML for editable text layers, and source attributes
   for image layers. The authored text block can remain a single layer even
   when a range inside it has its own formatting. Independently selectable
   images previously excluded by their text or link ancestor are appended
   after the existing layer IDs to preserve those IDs where possible. Mixed
   image/text containers retain whole-block styling, but their copy cannot be
   replaced as a single block because it would destroy the indexed image nodes.

A frozen frame is a renderable document copy, not a screenshot or a self-contained
asset bundle. It may still resolve styles, fonts or images. Suppressing an
animation does not promise fidelity to an arbitrary animation frame. An ordinary
iframe can reflow when its size changes; that is not a second captured viewport.
A recovered capture instead holds the recorded CSS dimensions and fits its
display to the browser. The
draft is keyed to the conditions at load time, not to whichever size the window
happens to be at on exit.

## 4. Domain model

| Term | Meaning in Beta 3 |
| --- | --- |
| **Capture context** | Exact page URL, viewport width and height, and device pixel ratio. Browser profile and origin bound access to the local draft. |
| **Frozen layer** | A meaningful element in the clone, with a capture-local ID, identity evidence, structural path and original state. Its ID is not a durable source-code identifier. |
| **Original** | The view with layer baselines restored and no operations applied. It is not a second live visit to the source URL. |
| **Operation** | A typed change to a layer with before and after state. The state includes inline style, editable text HTML, or image source attributes and a replacement asset ID where applicable. |
| **Experiment** | The clone after replaying the applied portion of the operation list. |
| **History cursor** | The count of applied operations. Entries after it are available to Redo, but are not part of the visible result. |
| **Layer note** | A numbered observation with a layer anchor, view, cursor, state, geometry and scroll. It can outlive the operation it describes. |
| **Image asset** | A local raster replacement or kept cutout with an opaque ID, asset name, type, size and intrinsic dimensions. Its bytes live in IndexedDB; its runtime object URL is temporary. |
| **Draft record** | The versioned JSON representation of the experiment. It contains affected-layer baselines, optional notes and referenced image metadata, not a serialized copy of the complete frame or the image bytes. |
| **Export** | An explicit dated download or file in a linked project export directory, with available referenced replacement-image bytes or the preserved saved record if matching or binary recovery fails and there is no new history to export. |
| **Project export destination** | A browser-authorised directory handle for `.devsigner/exports/` under a user-selected project root. It is separate from the operation record and is remembered per trusted local site origin. |

Selection, controls visibility, toolbar position, image crop mode and the image
proportion-lock toggle are session UI state. They aren't edit operations and aren't restored
from the JSON. A hidden inspector or selection outline doesn't change the
experiment. A resize constrained by the lock or Shift held at the start of a
drag still records an ordinary `resize-layer` operation with the resulting
dimensions.

## 5. Operations and replay

```mermaid
flowchart TD
    INPUT["Drag, resize, format or edit in Experiment"] --> PREVIEW["Preview the change on the selected layer"]
    PREVIEW --> COMMIT{"Did layer state change?"}
    COMMIT -->|"Yes"| OP["Append one operation and advance cursor"]
    COMMIT -->|"No"| SKIP["Keep history unchanged"]
    OP --> SAVE["Attempt to save the record"]
    BASE["Restore the captured layer baselines"] --> MODE{"Which view?"}
    MODE -->|"Original"| ZERO["Apply zero operations"]
    MODE -->|"Experiment"| PREFIX["Replay operations up to cursor"]
```

A drag previews a translation and commits one `move-layer` operation when it
finishes. Snapping compares edges and centres against the viewport and nearby
independent layers; it excludes ancestors and descendants of the moving layer.
Resizing writes bounds in the clone, so text can reflow rather than merely
scaling as an image. Text formatting, copy edits and inline CSS declarations
use the same before/after history rather than separate undo stacks. Reading a
computed value is inspection; applying or removing an inline declaration is an
operation. An image has the same history contract, with material and
presentation expressed as different operations.

The Inline CSS inspector reads property names and values from the selected
element's computed style in the frozen frame. Property selection fills the
computed value; clearing the value presents curated property-specific examples
and CSS-wide keywords filtered by the frame browser's `CSS.supports`. Selecting
a suggestion is inspection and draft input only. Apply remains the boundary
that commits a `set-css-property` operation; the property/value draft and
suggestion menu are not persisted in experiment history.

Weight and style controls read the frozen document’s declared faces. A slider
previews a declared range and commits on release. Scoped inline spans preserve
the authored block. See [typography](DEVSIGNER_FONT_AWARE_TYPOGRAPHY.md).

### Image-layer operations

| Operation | What changes in the clone |
| --- | --- |
| `replace-image` | A local raster file is decoded, stored under an asset ID and applied to the selected `img`. Current CSS width and height are retained; the original `src`, `srcset`, `sizes` and each `picture` source's `srcset` and `sizes` remain in the baseline. The responsive source candidates are disabled while the replacement is applied. |
| `remove-background` | Explicit local authorization and preview precede Keep. The transparent PNG becomes one new asset without changing crop, filters or frame. |
| `image-fit` | `object-fit` changes how material fits the frame. |
| `image-position` | `object-position` changes its alignment within the frame. |
| `image-zoom` | `object-view-box` selects a source inset (100–400% zoom) where supported by the browser. The inset follows the current visible focal point, constrained to source bounds; `object-position` and frame dimensions do not change. |
| `image-pan` | A drag in crop mode changes `object-position` and, if needed, redistributes the source-crop insets while preserving their total and the frame geometry. |
| `image-filter` | Grayscale toggle or brightness/contrast slider modifies the computed filter chain, preserving unrelated functions and their order. A slider gesture previews live and commits on completion. |
| `move-layer` / `resize-layer` | The geometry of the image frame changes independently of its source and presentation. |

Replacement decodes the chosen file before committing. It writes the file to
the local asset store before recording a reference, checks that the original
selection and its state still match after asynchronous work, and leaves the
original unchanged if the file cannot be decoded or stored. Crop mode only pans
when fit or zoom provides room to move; arbitrary custom CSS crop syntax is
not inferred. CSS background images and SVG uploads are outside the trial.

Switching views restores the baseline and replays the relevant prefix. Undo and
Redo move the cursor. A new operation after Undo replaces the unapplied tail:
this is linear history, not a tree of alternatives. Revert Layer removes that
layer's operations from both the applied prefix and the redo tail, then replays
the remaining operations with an adjusted cursor. This is an operation-level
scope, not a promise that layout changes cannot affect adjacent elements.

In-progress copy is a special case. While the reviewer is typing, Devsigner can
serialize the pending change as an `edit-copy` operation without waiting for the
in-memory edit session to close. Completing the edit commits it to history.

## 6. Persistence and recovery

```mermaid
flowchart TD
    CAPTURE["Load a fresh capture"] --> LOOKUP["Read draft for exact URL and capture viewport"]
    LOOKUP -->|"No saved record"| NEW["Start with empty history"]
    LOOKUP -->|"Saved record found"| CHECK{"Schema, cursor and affected layers match?"}
    LOOKUP -->|"Storage unavailable"| WARN["Continue with a storage warning"]
    CHECK -->|"Yes"| ASSETS{"Referenced image assets available?"}
    ASSETS -->|"Yes"| REPLAY["Restore history and replay the applied prefix"]
    ASSETS -->|"No"| PRESERVE
    CHECK -->|"No"| PRESERVE["Leave saved record untouched and warn"]
    PRESERVE --> RECOVER["Inspect or export before explicit discard"]
```

The tab writes a `devsigner.experiment` record to the page origin’s `localStorage`.
It uses version 2 for ordinary drafts and version 3 for notes or note numbering. The existing `devsigner:experiment:v1:` key namespace is retained
for compatibility; it includes the exact URL, width, height and device pixel
ratio. The payload version, not the key prefix, determines the record format.
Version 1 is still readable when layer identities and baselines match; style-only
image states lacking source attributes inherit those of the current baseline.

Restore checks record shape and cursor, matches each affected layer's ID,
identity, path and stored original state against the newly captured clone, then
loads referenced replacement image blobs before replaying. The asset store is
the page origin's `devsigner-assets` IndexedDB database, `images` object store.
The JSON holds asset IDs and metadata, while files remain in IndexedDB. Object
URLs are generated for the active session and are not persisted in the JSON.
This is an affected-layer and asset-availability check, not a hash of the whole
page, its stylesheets or every original image. The **Experiments** panel
enumerates other saved captures for the exact URL within the same origin.
Explicit Resume uses the recorded viewport in the iframe, with a fitted
display transform and coordinate mapping for editor controls. The current
browser pixel ratio must match. No automatic cross-viewport replay or draft
migration takes place.

**Open JSON** accepts compatible exported records after validating the page,
capture, affected layers and replacement-image bytes. A successful import is
stored separately from the ordinary capture key, with freshly allocated image
asset IDs and the original operation history. An invalid or unmatched import
does not create a persisted draft. Imported drafts are editable copies, not
named immutable snapshots.

Before writing, the tab compares the current stored value with the last value it
observed or saved. If it detects a change from another tab, it stops autosaving
and reports the conflict. This is a stale-write check, not a locking protocol or
a merge strategy. Storage failure is surfaced separately from **Saved locally**.
Failed image storage stops that replacement before a history entry is
committed; missing referenced images stop restore and leave the saved record
unchanged. The reviewer can export the in-memory experiment if a JSON write
doesn't land.

Assets referenced by notes, applied history or the unapplied redo tail remain
available. After successful draft writes, the runtime releases local replacement
assets it has loaded that are no longer referenced by either any saved draft
on the origin or the in-memory history and notes. This includes cleanup after
a layer revert or Reset.
Transient copy-edit saves do not delete still-reachable redo assets. This is
targeted cleanup, not an exhaustive garbage collector for the whole origin.

Holding **Exit** for 2 seconds closes the overlay and leaves the saved record
alone. **Reset** clears
the current experiment and attempts to remove its saved draft, subject to the
storage and stale-write checks. Kept notes require confirmation before Reset.
A mismatched saved record has a separate discard
confirmation. Reset is not a rollback of the underlying site.

## 7. Handoff and acceptance

Export includes the source URL, capture metadata, total layer count, affected
layer references and baselines, operation list, history cursor and kept notes.
It embeds
available replacement-image data as data URLs in the asset list, including
files only referenced by Redo or a note. A draft whose baseline no longer
matches can
still export its replacement assets if available; otherwise the saved JSON is
preserved and exported with a warning. In particular, the last operation need
not describe what's visible if part of the history has been undone.

The export is useful evidence for a person or coding collaborator, but it
doesn't store an acceptance decision, a source patch, or a complete visual
target. Opening a compatible export is a recovery operation, not a publish or
acceptance flow.

### Project-folder export

On supported loopback origins, the reviewer may explicitly select the target
website project root via Chrome's directory picker. The runtime creates the
dedicated `.devsigner/exports/` subdirectory and stores only the resulting
directory handle and project label in the origin-local IndexedDB database
`devsigner-project-export` (`settings` store). It does not persist a root handle
or transmit a filesystem path to the server. The mapping is origin-scoped,
independent of the page/viewport key used for draft persistence. Only trusted
local websites should be granted a folder; browser permission is origin-scoped
and may require renewal. Other sites/browsers retain direct download.

When the reviewer presses Export JSON with a linked folder, permission is
checked before serialization. A snapshot of the current record and referenced
image blobs is encoded using the same export contract as a download. The
runtime creates a unique date-and-time-stamped file and confirms completion
after the writable stream closes. It does not overwrite a previous export.
The date in the filename is local export time, independent of the draft's
`updatedAt`. Permission failure leaves the experiment and earlier files intact;
Download remains a separate action. Changing or unlinking the remembered
folder also leaves all earlier exports intact. This is not a live sync or a
general filesystem-write API.

The founding design separates three things: the visual baseline, a human-approved
target and the rendered result of a separate implementation. A future accepted
target would need to say which experiment and viewport were approved, what was
intended to change, and what should remain unchanged. That would give Binareyes
something to check without treating exploratory history as an instruction to
rewrite the site. Neither target acceptance nor that verification integration
is implemented in Beta 3.

## 8. Candidate invariants

| ID | Invariant | Beta 3 evidence or limit |
| --- | --- | --- |
| `DS-I01` | Visual exploration doesn't mutate the live page's content or source files. | Operations are applied in the iframe. The verifier compares the live `<main>` before and after. Explicit project export writes a review artifact, not an application-source patch. |
| `DS-I02` | The baseline remains reachable without destroying the trial. | Original applies zero operations; returning to Experiment uses the same cursor. |
| `DS-I03` | A recorded operation belongs to a layer in a defined capture. | Restore compares identity, path and baseline for affected layers before replay. Cross-version matching is not guaranteed. |
| `DS-I04` | The record distinguishes recorded history from the visible result. | The history cursor survives export and restoration, including an unapplied redo tail. |
| `DS-I05` | A known conflict is visible and must not silently replace the stored draft. | The runtime warns on a mismatched record, a detected stale write or unavailable storage. |
| `DS-I06` | Persistence and export cannot confer approval. | The reviewer can save or download a trial; no accepted-target state is recorded. |
| `DS-I07` | Replacement material, presentation and frame geometry remain separately editable, with the original reachable. | The image verifier compares frame geometry before/after replacement, checks presentation, proportional resizing and replay of the original responsive source. |
| `DS-I08` | A replacement reference must not silently replay without its asset. | The image verifier checks durable local bytes, redo-tail retention, embedded JSON data, mismatch recovery and missing-asset protection. |
| `DS-I09` | Explicit exports may be saved in a user-linked project folder without overwriting earlier artifacts or conflating export with draft persistence. | The project-export verifier checks distinct dated filenames, remembered handles, permission denial, independent download and unlink. The native Chrome check confirmed two actual macOS files across a page reload. |

## 9. Evidence and open questions

The [browser verifier](../../scripts/verify-devsigner.mjs) exercises the tested
portfolio page: layer selection, movement, snapping, resizing, block and inline
formatting, copy, CSS edits, view switching, save and export, restore with Redo,
Reset and Exit. Its source-preservation assertion covers the live `<main>` on
that fixture. It is not proof of pixel parity on arbitrary pages, identical
behaviour at every viewport, or restoration across a changed site.

On 16 December 2026 the verifier passed against the local portfolio bridge in
an isolated Chrome context. The desktop capture contained 46 layers. Export,
restore with Redo, and Reset passed; the live `<main>` comparison was unchanged
and the verifier recorded no browser errors.

On 19 December 2026, both browser verifiers passed after the image-layer trial
that became Beta 2.
The existing portfolio check again reported 46 layers, unchanged live `<main>`
and no browser errors. The [isolated image proof](../../scripts/verify-image-edits.mjs)
verified linked and responsive image selection and replacement, preserved box
geometry, fit/position/zoom, proportion lock, invalid-file handling, Original,
undo/redo, closing and restoring the tab, embedded-image JSON, mismatch and
missing-asset recovery, version 1 migration, per-layer revert, cleanup, Reset
and untouched live source. An actual Chrome reference-page preview exposed the
new controls on a selected image from an 81-layer capture; Krystian confirmed
the trial worked. This is evidence for the tested local workflows, not arbitrary
cross-site compatibility or a published release.

The dated project export was also verified on 19 December. The automated
[project-export proof](../../scripts/verify-project-export.mjs) uses real browser
directory handles in an isolated origin-private filesystem, with a simulated
picker to exercise storage, unique-file creation, asset bytes, cancellation and
denied permission. A separate native Google Chrome picker test selected a
temporary local folder, exported once, reloaded the page and exported a second
distinct file without reselecting the folder. Both actual files were parsed and
matched the expected operation payload. The test draft, folder mapping and
temporary files were then removed.

On 20 December the isolated image verifier was extended to check direct crop
panning and live filters. It confirmed fixed frame bounds, the change in the
rendered zoomed crop, a single operation per drag or slider gesture, filter
composition, Original/Experiment, Undo/Redo, export and restoration. All four
browser verifiers passed; the updated image inspector and crop mode were also
observed in actual Chrome on the reference page.

The [Beta 3 record](../BETA-3.md) links the cutout, font and layer-note proofs,
including note-only recovery and retention of assets after a layer revert.

Open research questions:

- What layer identity remains useful after a legitimate redesign, without
  risking replay into the wrong element?
- How should multiple captures belong to one idea without inferring responsive
  rules from separate frames?
- What must a reviewable accepted-target artefact carry beyond the draft:
  visual evidence, source anchors, an explicit approval, or all three?
- How should the image operation model extend to background images and
  responsive image decisions without conflating presentation
  with source replacement?

## 10. Traceability

| Design area | Evidence |
| --- | --- |
| Origin, correction sequence and tool boundary | [Founding workflow](DEVSIGNER_FOUNDING_WORKFLOW.md), [Provenance](../PROVENANCE.md) |
| Current working sequence and release scope | [End-to-end workflow](DEVSIGNER_END_TO_END_WORKFLOW.md), [Beta 3](../BETA-3.md); [Beta 2](../BETA-2.md) for the preceding checkpoint |
| Loopback boundary and clone construction | [Service](../../server.mjs), [browser runtime](../../public/devsigner.js) |
| Layer state, replay, storage and download | Runtime `assignLayers`, `commitOperation`, `applyHistory`, `experimentRecord`, `restoreExperiment` and `exportExperiment` |
| Image material, crop, geometry and storage | Runtime `imageState`, `applyImageState`, `replaceSelectedImage`, `applyImageStyle`, `assetTransaction` and `loadImageAssets` |
| Explicit project export | Runtime `chooseProjectFolder`, `restoreProjectFolder`, `serializeExperimentExport`, `writeDatedExport`, `exportExperiment`; [project-export verifier](../../scripts/verify-project-export.mjs) |
| Browser evidence | [Browser verifier](../../scripts/verify-devsigner.mjs); [Image verifier](../../scripts/verify-image-edits.mjs); [CSS suggestions verifier](../../scripts/verify-css-suggestions.mjs); [Project-export verifier](../../scripts/verify-project-export.mjs); [Beta 0 proof](../BETA-0.md) for the original standalone test boundary |
