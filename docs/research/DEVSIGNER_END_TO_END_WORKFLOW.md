<!-- @format -->

# Devsigner end-to-end workflow

Devsigner starts with a rendered page and a change someone wants to try. The
reviewer can move a headline, change its copy, or try another image in the same
frame before deciding whether any of that should go into code. The working
surface is a frozen viewport with editable layers. The current workflow is
[Beta 3 · DevToolkit](../BETA-3.md); the [founding record](DEVSIGNER_FOUNDING_WORKFLOW.md)
explains why it is separate from DevNotes.

```mermaid
flowchart TD
    PAGE["Open the rendered page at the viewport to test"]
    FREEZE["Load Devsigner and freeze the frame"]
    EDIT["Select a layer and try a change in Experiment"]
    COMPARE["Compare with Original"]
    DECIDE{"What does the reviewer want to do?"}
    SAVE["Exit with the locally saved draft"]
    RESUME["Reopen the page or resume a saved capture"]
    EXPORT["Export dated JSON to a linked folder or download"]
    RESET["Reset the experiment and its local draft"]

    PAGE --> FREEZE --> EDIT --> COMPARE --> DECIDE
    DECIDE -->|Keep trying| EDIT
    DECIDE -->|Come back later| SAVE --> RESUME --> FREEZE
    DECIDE -->|Keep a separate record| EXPORT
    DECIDE -->|Discard| RESET
```

## Control contract

- **The reviewer owns the trial and the judgement.** The canvas shows how the
  change looks in this viewport. Neither a download nor a saved draft means
  the reviewer has approved it for implementation.
- **Devsigner owns the copy and its history.** The live page supplies the
  render. Movement, resizing, copy, formatting, inline CSS and image operations
  apply to the overlay. Original shows the frozen starting state without
  erasing the experiment. Undo, Redo and per-layer revert let the reviewer
  change course.
- **Implementation happens separately.** A collaborator can use the export to
  see what was tried, then work in the site's source and check the actual page.
  Devsigner doesn't mutate the source or emit an approved implementation.

## The mappings underneath

1. **Viewport to layers.** The runtime clones the rendered document into a
   script-free iframe and indexes meaningful elements. An authored headline can
   stay one layer even when an inline word has its own formatting. A rendered
   image can be its own layer even inside a linked item. This is one captured
   viewport, not a set of responsive layouts.
2. **Layer to operation.** An edit records the affected layer and its before
   and after state. Original applies no operations. Experiment replays through
   the history cursor, so a draft can preserve edits that are still available
   to Redo without showing them as part of the current view.
3. **Experiment to draft and export.** Autosave uses the page origin's browser
   storage, keyed by exact URL, viewport dimensions and device pixel ratio.
   Resume in the same profile and capture conditions, or choose a saved
   capture from Experiments. The original viewport is fitted to the current
   window for display only. Devsigner checks the saved
   affected layers against the new capture before replaying them. It warns rather
   than silently overwriting a mismatched draft or a draft changed by another tab.
   Replacement files are saved separately from the JSON operations in local
   IndexedDB. Export JSON contains the viewport, layer count, affected-layer
   baselines, operations, history cursor, kept notes and referenced image data.
   A user-chosen directory can retain dated export files for the project's
   collaborators; the loopback server stores neither drafts nor export files.

## Type and observations

Select a block or a phrase in text editing mode. Try a declared weight or
style and compare it with Original. A weight slider previews the change
before release. See [font-aware typography](DEVSIGNER_FONT_AWARE_TYPOGRAPHY.md).

Use **+ Note** on a layer in either view, then **Keep**. The marker follows
the layer; the note holds the earlier observation even if the design changes.
A note alone can start a draft. See [layer notes](DEVSIGNER_LAYER_NOTIES.md).

## Image-layer workflow

Select a rendered image in Experiment. **Replace image** chooses a local file
without resizing the existing frame. **Fit**, **Position** and **Zoom** change
how the image is presented within it. Double-click or choose **Reposition image**
to drag its contents within the frame; Escape, Done or selecting another layer
returns to normal selection. **Grayscale**, **Brightness** and **Contrast** let
the reviewer compare image appearance through non-destructive live previews.
The selection handles still change the
frame itself; **Lock proportions** or Shift held at the start of resizing
constrains its proportions. Original restores the source image and its original
presentation. Returning to Experiment replays the trial, including its image
reference. Zoom is available where the browser supports `object-view-box`.

The reviewer can thus compare different visual material within an existing
composition, or test the same material with a different crop and geometry.
CSS background-image replacement is not yet part of this workflow.

On a supported Mac, **Remove background** opens local authorization, then
previews the cutout in the frame. Keep the PNG as one operation or cancel.
See [background removal](DEVSIGNER_BACKGROUND_REMOVAL_IMPLEMENTATION.md).

## Keep, hand off or discard

**Saved locally** confirms that there is a browser draft. Hold **Exit** for
2 seconds to remove the overlay without clearing that draft. **Export JSON** in the inspector makes a
separate dated file when the record needs to travel or outlast browser storage.
For a trusted local website, **Choose folder** links its project root and
creates `.devsigner/exports/`. Subsequent exports save new files there across
that site's pages, subject to browser permission. **Download** remains available
independently; the user can change or unlink a destination without deleting its
existing files. Saving to the project is not acceptance or source implementation.
**Reset** discards the experiment and clears its saved draft after confirming
any note deletion. It doesn't reset
the site. DevNotes annotations and notebook snapshots are separate records.

**Open JSON** opens a compatible exported experiment as an independent draft.
The file's page, capture and original layer states must match, and referenced
replacement images must be available in the export. The imported draft receives
its own storage key and asset identities; earlier drafts remain intact.

The [browser verifier](../../scripts/verify-devsigner.mjs) checks the visible
comparison, JSON export, restoration with Redo still available, and Reset. It
also compares live `<main>` before and after the overlay. The
[image verifier](../../scripts/verify-image-edits.mjs) exercises replacement,
crop and size, history, local asset recovery, export and live-source preservation.
Named immutable snapshots, formal accepted targets, responsive frames and Binareyes
handoff remain outside this workflow. See [Architecture](../ARCHITECTURE.md) for
the underlying state model.
