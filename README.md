# Devsigner

**Beta 3** — `0.0.0-beta.3`

What if the headline were a little lighter? Would the image sit better on the
page without its background? With Devsigner, you can try both on the page
you’re looking at, compare the results and leave a note about what worked.

The name pairs **DevTools** with **designer**. The inspector starts with the
page’s actual elements and CSS. Instead of working out a code change for every
idea, you can work directly with the type, images and spacing. Devsigner freezes
one rendered viewport into an editable copy. The live page and its source stay
untouched.

## Try it

```sh
npm ci
npm run dev
```

The server binds only to loopback. On macOS, use
`./scripts/devsigner-server.sh` instead to start or reuse a background server.

Open the [local dashboard](http://127.0.0.1:4349/) and drag **Load Devsigner**
to the Chrome bookmarks bar. Open a trusted local page and click the bookmark.
To resume a draft, reopen the same page in the same browser profile and
viewport, then click **Load Devsigner**.

Click an element to inspect its position and size. Drag it or its label to move
it, or resize it with the handles. Alignment guides snap to nearby layers and
the viewport. Switch between **Original** and **Experiment** to compare.
**Undo** and **Redo** use ⌘Z and ⇧⌘Z (Ctrl on other platforms). **Revert layer**
removes that layer’s edits without clearing the rest of the experiment.

## What’s in Devsigner

**Type.** Double-click text to edit the copy. Select a phrase to format it
independently, or work on the whole block. The inspector shows the CSS family,
weight and style. A declared weight range gives you a live slider and numeric
input; discrete weights give you a list. Switching to Italic keeps the weight
where available, otherwise it selects the nearest declared weight and tells you.
If the browser can’t verify the available faces, Devsigner labels the CSS
fallback. Size, leading, tracking, case, alignment, underline and strike-through
remain available.

Use ↑ or ↓ in Size, Leading and Tracking to change the value by 1 px.
Hold Shift for 10 px. Each step is undoable.

**Images.** Replace a raster image without changing its frame. Double-click to
reposition the contents, then zoom around the visible focal point where the
source bounds allow. Fit, position, grayscale, brightness and contrast are
reversible. Lock proportions or hold Shift when resizing the frame.

**Cutouts.** On a loopback page with macOS 14 or newer and Swift available,
choose **Remove background** and authorize local Apple Vision processing.
If the browser can’t read the image, choose a local copy. Review the transparent
PNG in the same frame with the same crop and filters. **Keep cutout** adds one
undoable edit; **Cancel** leaves the previous image intact. Check detached
details and translucent edges before keeping the result.

**Notes.** Choose **+ Note** beside a layer heading and write what you noticed.
**Keep** adds a numbered marker that follows the layer. The note remembers the
state you saw when you opened the card. A dashed marker signals an earlier
state. Find offscreen notes or hide markers in **Notes**. Design Undo and Redo
leave notes intact, and you can save an experiment with only notes.

**Inspector.** Drag the lower-right corner to resize the inspector, or focus
it and use the arrow keys. Double-click the corner or press Enter there to
restore automatic sizing. Move or hide the toolbar and inspector independently. Collapse
the sections you don’t need. **Inline CSS** suggests properties and shows
computed values. Clear the value field for suggestions, or type your own
declaration. Only **Apply** commits a suggestion. Remove a declaration from
the newest-first list to try the layer without it.

For lengths such as width, `200` means `200px`. Use ↑ or ↓ to step a pixel
value before applying it. Explicit units and unitless values such as opacity
and line-height keep their CSS meaning. Image Position also accepts bare
pixel offsets, such as `12 -5`.

## Save, reopen and share

Hold **Exit** for two seconds to close the overlay and retain your draft. Exit
remains available when the toolbar is hidden. **Reset** clears the active
experiment and asks before deleting kept notes.

**Experiments** lists saved drafts for this page, including drafts from other
viewport sizes. Choose **Resume** to reopen the original viewport fitted to the
available window, or **Use current viewport** to return. **Open JSON** validates
an exported experiment against its original page and capture, then opens a
separate local draft with its own replacement image assets. Neither action
overwrites another draft. The browser pixel ratio must match the capture.
Open only trusted exports (up to 128 MB). If a page has changed, Devsigner
warns instead of overwriting a mismatched draft.

**Export JSON** (or `window.__devsigner.exportJSON()`) includes the history,
its current position, kept notes and referenced image bytes, including images
kept only by a note. Exporting does not approve a design for implementation
or remove the draft.

For a trusted local website, use **Choose folder** once to select its project
root. Devsigner creates `.devsigner/exports/` and remembers the destination for
the same site origin. Subsequent **Export JSON** actions save uniquely dated
files there; **Download** remains available separately. Chrome may ask for
folder permission again. Click the linked folder label or **View exports** in
the save confirmation to browse the actual saved JSON files, newest first, and
download an exact existing file. The label is not an absolute filesystem path.
Unlinking a folder leaves its export files intact. Review them for private
notes and image data before committing or sharing them.

## Origin and milestones

Devsigner grew out of the DevNotes Beta 3 frozen-canvas experiment on 8 October
2026. Krystian wanted to move a real headline, change its copy and go back to
what she had before without asking a coding collaborator to implement each
trial. The [founding record](docs/research/DEVSIGNER_FOUNDING_WORKFLOW.md)
traces that decision. [Provenance](docs/PROVENANCE.md) preserves the original
DevNotes commits and the standalone extraction.

| Milestone | What changed |
| --- | --- |
| [Beta 0](docs/BETA-0.md) | Freeze and manipulate a rendered page. |
| [Beta 1](docs/BETA-1.md) | Save, recover and export reversible experiments. |
| [Beta 2](docs/BETA-2.md) | Work with image material, framing and appearance. |
| [Beta 3](docs/BETA-3.md) | Remove backgrounds and work with declared font weights and styles. Layer notes followed. |

DevNotes remains the live-page notebook. Devsigner is a standalone design tool
with its own local service and experiment history. The public repository’s
package, `@toolinko/devsigner`, is private and unpublished. A shared launcher,
a formal implementation handoff and Binareyes verification remain open
directions. See the [workflow](docs/research/DEVSIGNER_END_TO_END_WORKFLOW.md),
[architecture](docs/ARCHITECTURE.md), [system design](docs/research/DEVSIGNER_SYSTEM_DESIGN.md)
and [backlog](docs/BACKLOG.md).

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
geometry, fit, position, zoom, direct panning, filter controls, proportion lock,
history, asset persistence and export, mismatched drafts, and the unchanged live page.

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
