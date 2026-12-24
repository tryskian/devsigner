# Beta 2

Date: 19 December 2026
Status: active local frozen-canvas milestone
Package version: `0.0.0-beta.2`

The desktop inspector starts at the upper-left and the toolbar at the
lower-right, both with equal 30 px edge spacing. Narrow windows use equal
12 px spacing. Both panels remain independently movable; a dragged toolbar
still tracks changes in viewport size.

Collapse **Experiments & export** to hide the entire save, export destination,
capture and draft block. The saved count stays visible, and the inner
Experiments list has its own disclosure. Text formatting, Image, Inline CSS
and Declarations also collapse independently. Long experiment and declaration
lists scroll within their sections. The browser remembers explicit section
preferences per site origin; these preferences are separate from the
experiment, its history and its exported JSON.

**Exit** shares the toolbar's monochrome styling, single-stroke outline and
button height. It turns red only during an active hold. When the toolbar is
hidden, a compact recovery
pair in the lower-right keeps Exit available next to **Show toolbar** (or
**Show UI** when both panels are hidden). Exit retains the saved experiment,
just like the toolbar action. Hiding only the inspector still shows the single
**Show controls** button and leaves Exit in the toolbar.

Hold Exit for 2 seconds to close the overlay. A small, twelve-segment progress
indicator appears above the button and briefly shows the final filled segment
before closing; releasing or moving away early cancels it. Enter or Space can be held
when the button is focused. Assistive virtual activation can confirm with a
second activation. Closing continues to retain the existing saved draft.

Beta 2 carries forward [Beta 1](BETA-1.md)'s reversible editing model and
extends it to image material and presentation. The image-layer trial was
implemented and accepted locally on 19 December, then promoted to its own
version. The live page and its source remain unchanged.

## Added since Beta 1

Selecting a rendered `img` reveals **Image** controls in the existing inspector:

- **Replace image** chooses a local PNG, JPEG, WebP, AVIF, GIF or BMP file,
  retaining the current rendered frame.
- **Fit** and **Position** adjust how the image appears within its frame.
- **Zoom** adjusts the source crop independently of the frame in browsers
  supporting `object-view-box`. After repositioning, zoom aims to keep the
  currently visible focal point in place, clamping the crop at source edges
  when necessary. Zooming to 100% removes the source crop.
- **Reposition image**, or a double-click on the image, lets the reviewer drag
  the image inside its frame. Escape, Done or selecting another layer exits.
  The drag changes `object-position` and, when zoomed, the source crop insets;
  it does not translate or resize the frame. A completed drag is one undo step.
- **Grayscale**, **Brightness** and **Contrast** edit the selected image's CSS
  filter. The two sliders preview continuously and commit one operation when
  released; 100% is neutral for either. Existing unrelated filters are retained.
- **Lock proportions**, or Shift held at the start of an image resize,
  constrains the frame's aspect ratio.

### Mac-local background removal trial (23 December)

On a supported Mac, the Image inspector provides **Remove background** on
loopback development pages. The Devsigner-owned processing window shows the
selected source and asks for explicit local authorization. If the browser
cannot read the rendered image, choose a local copy instead. The processor
accepts a single-frame PNG, JPEG, WebP, AVIF, GIF or BMP (up to 16 MB,
16 megapixels and 8192px in either dimension). It uses Apple Vision locally,
returning an uncropped transparent PNG. No image is sent to a cloud service.

The returned image appears in the frozen frame, preserving its dimensions,
crop and filters. **Keep cutout** persists a new image asset and one reversible
operation; **Cancel**, selection/view/history changes and Exit discard the
unaccepted result. Exports contain the kept PNG bytes, not a request to rerun
the model. This implementation is local and tested, pending Krystian's review;
mask quality, detached subjects and physically accurate transparent materials
are not guaranteed. See the [implementation record](research/DEVSIGNER_BACKGROUND_REMOVAL_IMPLEMENTATION.md).

Linked images and responsive `picture` sources remain independently editable.
Original, Undo, Redo, Revert Layer and Reset recover the relevant source and
presentation states. Mixed image/text containers retain whole-block styling,
but not whole-copy editing, so independently indexed image nodes survive.

Image appearance can also be adjusted through the existing **Inline CSS**
inspector using `filter` values such as `grayscale(1) contrast(1.1)`. The image
controls reflect the computed filter and share the same reversible style
history; these are not destructive changes to image files. Direct panning works
where the fit or zoom leaves room to move; unusual custom view-box or position
syntax may still require editing the CSS directly.

### Computed CSS suggestions

The Inline CSS property field suggests rendered properties alongside their
computed values. Choosing a property fills its current computed value, and
changing the selected layer or comparing Original/Experiment refreshes it.
Clearing the value reveals browser-validated property-specific keywords, common
editable examples and supported CSS-wide keywords. Arrow keys, Enter and pointer
selection work in both fields. Free-form CSS remains available; a suggestion or
computed read never creates an operation until **Apply** commits it.

The inline declaration list displays the most recently changed properties first.
This is display order only: the actual CSS declaration order and chronological
operation/export history remain unchanged.

This is a browser-driven property list with curated value suggestions, not an
exhaustive enumeration of the CSS grammar.

### Font-aware typography trial (23 December)

The text inspector now identifies the current CSS family, numeric weight and
style of a block or selected text range. A declared weight range receives a
live slider and numeric input; declared discrete weights receive a selector.
Available style choices reflect the frozen document's font declarations. The
current weight is retained on a style change when available, or adjusted to the
nearest declared weight with a notice. For families without usable descriptors,
the controls accept CSS weight and style values and label availability unverified.

Weight changes stay compatible with an explicit `wght` setting while preserving
unrelated variation axes. A selected inline range receives precise formatting
without rewriting the surrounding text or its markup. A completed slider gesture
is one reversible operation; cancellation restores the previous state and
selection. Font values and scoped spans use the existing history and JSON format.
See [font-aware typography](research/DEVSIGNER_FONT_AWARE_TYPOGRAPHY.md) for the
verified scope and limitations. The trial awaits user review.

### Layer notes trial (23 December)

**+ Note** on a selected layer opens a small floating note card with the familiar
Keep/Cancel interaction. Kept notes have numbered markers that follow the layer;
the Notes disclosure finds offscreen notes and can hide marker chrome. Each note
retains the observed layer state and geometry, distinguishing earlier context
when the layer changes. Notes are separate from the design operation history
and do not change the DevNotes notebook. Note-only drafts can be saved, exported
and independently imported. Version 3 of the experiment record stores the note
collection and keeps referenced replacement image data even after a layer revert.
Earlier version 1/2 drafts remain compatible. Reset confirms before deleting
notes. See [layer noties](research/DEVSIGNER_LAYER_NOTIES.md) for the local trial.

## Storage and compatibility

The version 2 experiment JSON references replacement image IDs and metadata.
Files live in the page origin's IndexedDB, not on the server or in the source
repository. **Export JSON** embeds the available replacement bytes, including
assets in the redo tail, for a portable handoff. Version 1 drafts remain
readable when their affected layers match. The existing draft-key namespace is
unchanged. Unreferenced replacement assets loaded by the runtime are released
after successful history changes.

**Exit** retains the local draft; **Reset** discards it. An unmatched draft or
missing replacement file is preserved with a warning rather than silently
overwritten. An export is evidence of a trial, not approval to implement it.

### Experiment recovery

**Experiments** discovers saved drafts for the exact page URL, including other
viewport sizes. Explicit Resume opens the recorded viewport at its original CSS
dimensions and fits the canvas to the available window. Its pixel ratio must
match the current browser. Original layer validation still governs replay.
**Use current viewport** reopens the ordinary working capture.

**Open JSON** reads a compatible exported experiment and validates its page,
viewport, layer baselines and replacement image data. It creates an independent
draft with a new storage key and independent asset IDs; the original draft and
JSON file remain unchanged. Invalid or mismatched files are not written. Reset
affects only the active draft, and assets reachable from another saved draft
are retained. Open only trusted Devsigner exports; files over 128 MB are
rejected. Named immutable snapshots and capture collections remain future
work.

### Dated project exports

On a trusted loopback website in a supported browser, **Choose folder** opens
the native directory picker. Select the website project's root; Devsigner
creates `.devsigner/exports/` and remembers only the output-folder handle in a
separate origin-local IndexedDB store. The choice applies across URLs and
viewports on that same origin. A different origin (including a different port)
requires its own selection. Chrome controls and may renew the write permission.

**Export JSON** writes a new dated file to the linked directory rather than
overwriting a previous export. The filename uses local export date and time,
page title and a unique suffix. **Download** still creates the same dated
artifact without folder storage. Click the linked folder label or **View
exports** in the save confirmation to inspect the actual dated exports, newest
first, and download a saved file without rewriting it. The folder label is a
relative location; Chrome does not expose its absolute filesystem path.
**Change folder** selects another destination even if it has the same name;
**Unlink** forgets the destination without deleting files. No folder is assigned
automatically and the loopback service never receives the path or writes files.
This is explicit artifact storage, not autosave to the project or modification
of site code. Exports may contain embedded image data; review them before
committing or sharing them. Other origins or browsers use ordinary downloads.

## Verification

The isolated image verifier and original Beta 1 interaction verifier passed
on 19 December. The image controls were reviewed in actual Chrome on the local
portfolio reference page, and Krystian confirmed the trial worked. See the
[system design](research/DEVSIGNER_SYSTEM_DESIGN.md) for the evidence boundary.

With the local service running:

```sh
npm run check
npm test
npm run verify
npm run verify:images
npm run verify:css
npm run verify:export
npm run verify:recovery
```

On a Vision-capable Mac, run the additional integrated verifier with an opaque,
single-subject PNG you have access to:

```sh
DEVSIGNER_CUTOUT_FIXTURE=/path/to/subject.png npm run verify:cutout
```

The project-export verifier exercises real browser filesystem handles in an
isolated origin-private test store. The 19 December native Chrome check also
created two distinct dated files in a temporary macOS folder, including a
repeat export after reloading the page with the original folder choice retained.
Both files were checked against the expected JSON and the test directory was
removed. No actual website repository was used for that proof.

The export drawer verifier also checks the clickable save confirmation,
newest-first listing, exact existing-file downloads, switching between
different destinations with the same folder name, permission denial and
unlinking without touching the saved files.

On 20 December, the image verifier additionally checked interior panning at
ordinary and zoomed fits, unchanged frame bounds, one history operation per
drag or slider gesture, live filter preview, retention of unrelated CSS filters,
Original/Experiment, Undo/Redo, JSON export and draft restoration. The other
browser verifiers and server checks also passed. The updated image inspector
and double-click crop mode were checked on the reference page in Google Chrome.

The hidden-controls refinement was separately verified across desktop and
narrow viewports: the recovery pair retains the normal edge spacing, can
restore the panels, and its Exit removes the overlay without discarding the
saved experiment or changing the live page. The hold refinement also verifies
monochrome default and hover, red active hold, stable bounds, the anchored
segmented progress indicator, short-press and pointer-leave cancellation,
mouse and keyboard holds, and restoration of the saved draft.
A brief press and a completed hold were checked in actual Chrome.

The experiment-recovery verifier checks discovery and reopening at a different
browser size, fixed capture dimensions, scaled selection and resize, JSON
round-trip with separate replacement assets, independent reset, rejection of
wrong-page and mismatched captures, and preservation of the live page. A
previously saved experiment was also recovered in actual Chrome at its original
capture size using the fitted canvas.

CSS background-image replacement, SVG uploads,
named immutable snapshots, responsive capture sets, source-code mutation and formal
accepted-target handoff are not part of this milestone.
