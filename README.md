# Devsigner

**Try the shape before code.**

Devsigner freezes a rendered page into a reversible layered overlay. It lets a
person move, resize and format captured elements, replace images and explore
their crops in context, then compare an immutable Original with an Experiment.
Reset or exit without changing the live page or its application source.

`Devsigner` is a provisional working name.

## Origin

Devsigner emerged from the DevNotes Beta 3 frozen-canvas experiment on
8 October 2026.

Krystian wanted to manipulate a real rendered interface before asking a coding
agent to implement each small visual experiment. The concept became precise
through a sequence of corrections:

1. not a more elaborate annotation system;
2. not live DOM authoring;
3. not a lasso-first mapping tool;
4. a frozen overlay of the current page whose meaningful rendered elements
   remain independently editable;
5. direct movement, resizing, text formatting and reversible comparison before
   implementation;
6. an accepted target that can eventually be handed to a coding agent and
   verified by Binareyes.

DevNotes remains the live markup notebook. Devsigner becomes the separate
direct-manipulation instrument.

The incubation proof is preserved in `tryskian/devnotes`:

| Commit | Incubation step |
| --- | --- |
| [`c354db5`](https://github.com/tryskian/devnotes/commit/c354db5) | Frozen canvas, layers, movement, resizing, Original and Experiment |
| [`304876a`](https://github.com/tryskian/devnotes/commit/304876a) | Whole text blocks, typography controls and alignment guides |
| [`f8c21fa`](https://github.com/tryskian/devnotes/commit/f8c21fa) | Inline word and phrase formatting |

See [`docs/PROVENANCE.md`](docs/PROVENANCE.md) for the extraction and release
lineage, and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the current
product boundary.

## Research notes

- [Founding workflow](docs/research/DEVSIGNER_FOUNDING_WORKFLOW.md): the
  correction that led to the frozen layered overlay and the split from DevNotes.
- [End-to-end workflow](docs/research/DEVSIGNER_END_TO_END_WORKFLOW.md): how a
  Beta 2 experiment goes from a rendered page to comparison, local save or export.
- [System design](docs/research/DEVSIGNER_SYSTEM_DESIGN.md): the capture, layer
  identity, replay and persistence model, with its tested and open boundaries.

## Beta 2

Beta 2 extends Beta 1's frozen-canvas workflow with image replacement, crop
controls and persistent replacement assets. The current local milestone supports:

- one frozen viewport;
- script-free layered page cloning;
- whole authored text blocks;
- object selection and Parent traversal;
- movement through the object or its layer label;
- alignment guides and snapping;
- width and height resizing;
- a draggable toolbar and inspector that can each be hidden and restored;
- independent collapsible inspector sections, with remembered preferences and
  bounded experiment and declaration lists;
- Exit controls in the toolbar and alongside the reveal action whenever the
  toolbar is hidden, with a deliberate 2-second hold to close;
- font size, line height and letter spacing;
- font-aware weight and style selection from the frozen page's declared faces,
  with live variable-weight preview and precise CSS fallback;
- small and large font-size steps;
- alignment and case transforms;
- whole-block and inline-range text formatting;
- experiment-local layer notes with a direct Keep/Cancel card, numbered
  markers and observed layer context;
- whole-block copy editing;
- local image replacement, fit, position, crop zoom, direct crop panning and
  proportion-constrained resizing on rendered image layers;
- grayscale, brightness and contrast controls with reversible live preview;
- computed CSS property and value suggestions, and applying or removing inline
  declarations;
- a native pointer inside frozen pages that hide the browser cursor;
- Undo and Redo;
- per-layer revert;
- immutable Original and editable Experiment views;
- browser-local experiment autosave and JSON export;
- discovery and reopening of saved experiments at their original capture size,
  plus opening exported JSON as an independent draft;
- complete Reset and Exit;
- source-page preservation verification.

[Beta 0](docs/BETA-0.md) preserves the initial extracted proof.
[Beta 1](docs/BETA-1.md) preserves the standalone visual editing and persistence
checkpoint. See [Beta 2](docs/BETA-2.md) for the active image-layer milestone and
its boundaries. The [backlog](docs/BACKLOG.md) tracks queued refinements and
separate feasibility investigations.

## Run

```sh
npm ci
npm run dev
```

The server binds only to loopback. On macOS, use
`./scripts/devsigner-server.sh` instead to start or reuse a background server.

Open `http://127.0.0.1:4349/`, then use **Load Devsigner** on a local page or
copy its bookmarklet into Google Chrome. To resume a draft, reopen the same
page in the same browser profile and viewport, then click **Load Devsigner**.
Select an image to reveal the **Image** controls; **Replace image** accepts a
local raster file and retains the current frame. Replacement files are saved
locally alongside the experiment's operation history.
Double-click an image (or choose **Reposition image**) to drag its contents
inside the frame; press Escape or click another layer to finish. Use **Zoom**
if the image fits the frame exactly. Changing zoom preserves the visible
focal point where the source bounds allow it. Grayscale, Brightness and Contrast apply
non-destructive filters, including a live preview while dragging the sliders.

The Mac-local **Remove background** trial lets you authorize a foreground mask
of the selected raster, review the transparent PNG inside its existing frame,
and explicitly Keep or Cancel it. It is feature-detected on loopback websites;
the first implementation requires Apple Vision and Swift on macOS 14 or newer.
No image is sent to an external service. The trial remains subject to review.

Select a text layer (or a word/phrase while editing copy) to use the **Text
formatting** controls. Declared discrete weights appear as choices; a declared
weight range also gets a live slider and precise numeric input. Style changes
use the available declared faces, preserving weight where possible. If the
browser cannot expose face metadata, the control identifies the CSS-only fallback
instead of claiming the exact installed face. The operation remains reversible.

Select any captured layer and choose **+ Note** beside its heading to write a
thought in context. **Keep** attaches a numbered marker to that layer. The
compact **Notes** disclosure finds notes even when their layers are offscreen;
the markers can be hidden without deleting them. A note preserves the layer's
observed state and can be edited without changing the design history. Notes
stay with the saved experiment and its JSON export, not the separate DevNotes
live-page notebook. Reset confirms before deleting kept notes.

Use **Export JSON** in the inspector to download the operations and any
referenced replacement image data for handoff, or call
`window.__devsigner.exportJSON()`. Hold **Exit** for 2 seconds to close and
keep the saved draft; **Reset** clears it.

**Experiments** lists saved drafts for this page, including drafts from other
viewport sizes. Choose **Resume** to reopen the original viewport fitted to the
available window, or **Use current viewport** to return. **Open JSON** validates
an exported experiment against its original page and capture, then opens a
separate local draft with its own replacement image assets. Neither action
overwrites another draft. The browser pixel ratio must match the capture.

For a trusted local website, use **Choose folder** once to select its project
root. Devsigner creates `.devsigner/exports/` and remembers the destination for
the same site origin. Subsequent **Export JSON** actions save uniquely dated
files there; **Download** remains available separately. Chrome may ask for
folder permission again. Click the linked folder label or **View exports** in
the save confirmation to browse the actual saved JSON files, newest first, and
download an exact existing file. The label is not an absolute filesystem path.
Unlinking a folder leaves its export files intact;
the files may contain replacement image data, so review them before committing
or sharing them.

## Verify

```sh
npm run check
npm test
```

For the browser interaction check, start Devsigner and the portfolio test
page, then run `npm run verify`. The verifier defaults to
`http://127.0.0.1:4331/`; set `DEVSIGNER_TARGET` to point it at a compatible
test page. It can use a local Codex Chromium helper, installed Google Chrome,
or the browser binary at `DEVSIGNER_BROWSER_EXECUTABLE`.

The verifier freezes the test page, moves and resizes its headline,
checks an alignment snap, changes block typography, formats one inline word,
edits the complete copy, compares Original and Experiment, resets, exits and
confirms the live `<main>` stayed byte-identical. The verifier also checks
CSS edits, JSON export, and restoring a draft and its redo history after
closing the experiment tab.

With the Devsigner service running, `npm run verify:images` uses an isolated
local fixture to check linked and responsive image replacement, preserved frame
geometry, fit, position, zoom, direct panning, filter controls, proportion lock, history, asset persistence and
export, mismatched drafts, and the unchanged live page.

`npm run verify:css` checks computed values, property-specific suggestions,
keyboard and pointer selection, explicit Apply, Original/Experiment, free-form
CSS, custom properties and unchanged live source.

`npm run verify:export` checks dated downloads, remembered project directories,
multiple non-overwriting exports, the live export drawer, same-name destination
switching, exact saved-file downloads, image data and permission failure using
isolated browser filesystem handles.

`npm run verify:recovery` checks draft discovery across viewports, fitting and
editing a recovered canvas, importing and re-exporting image data independently,
isolated reset and safe rejection of mismatched captures.

`DEVSIGNER_CUTOUT_FIXTURE=/path/to/subject.png npm run verify:cutout` exercises
the actual local processor, permission window, selected-source acquisition and
file fallback, provisional preview, cancellation, one kept operation, history,
PNG export and independent import on a supported Mac. Supply a single-subject
opaque raster you have access to; no private test artwork is bundled.

`DEVSIGNER_FONT_FIXTURE=/path/to/variable.woff2 npm run verify:fonts` tests
the font inspector against a local variable WOFF2 with a declared 100–900 weight
range and locally available Arial faces. It verifies block and selected-range
formatting, font loading, style matching, reversible preview, and JSON recovery
without editing the live source. No font files are bundled.

`npm run verify:noties` checks experiment-local note creation and cancellation,
moving markers, earlier-state context, independent design history, note-only
drafts and export, retained note image evidence, import, recovery and Reset.

## Package boundary

The provisional package identity is:

```text
@toolinko/devsigner
```

The source repository is public. The npm package is marked private and remains
unpublished during incubation. In the eventual
Toolinko SDK, Devsigner can remain independently versioned while exposing a
small import and handoff surface.

## Product family

```text
DevNotes    observe and communicate
Devsigner   manipulate and discover
Beable      implement the accepted target
Binareyes   verify that it landed
```

No automatic source-code mutation is part of the current product boundary.
