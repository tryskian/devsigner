# Beta 1

Date: 13 December 2026
Last updated: 19 December 2026
Status: preserved standalone checkpoint, superseded by [Beta 2](BETA-2.md)
Source checkpoint: `8848542`

Beta 1 continues the extracted Beta 0 proof using the later DevNotes Beta 3
runtime as its implementation source. The product owner is Devsigner. DevNotes
keeps the original incubation proof and annotation notebook, not the active
frozen-canvas development arc.

## Added since Beta 0

- The toolbar and inspector can be moved independently, hidden, and restored.
  A dragged toolbar keeps its relative position as the window resizes.
  **Hide controls** and **Hide both** also hide selection outlines and
  handles without deselecting the layer. **Hide toolbar** leaves them visible.
- **Hide controls** and **Show controls** switch labels without changing
  their background. **Original** and **Experiment** retain their active fill.
- Undo, Redo, and the layer count are hidden from the toolbar.
  Undo and Redo shortcuts still work. The inspector shows **Saved locally**
  once the experiment has saved or restored, and save warnings remain
  visible even with the inspector closed.
- The inspector remains available with no selected layer and shows geometry,
  text controls, and inline CSS when a layer is selected.
- Text size can be adjusted in small or large steps.
- Computed CSS values can be read; valid inline declarations can be applied,
  removed, undone, redone, or reverted per layer.
- Frozen pages with a custom hidden cursor regain a native pointer.
- Re-running the loader on an already open Devsigner repairs that pointer
  without clearing the experiment.
- Completed edits and the Undo/Redo position autosave as JSON in local browser
  storage. Reopen the same URL and viewport in the same Chrome profile and
  run the loader to resume. **Export JSON** in the inspector downloads the
  operation history, before/after values, affected-layer references, total layer
  count, and viewport metadata. The `window.__devsigner.exportJSON()` runtime
  method is also available.

Use **Load Devsigner** from the local dashboard at `http://127.0.0.1:4349/`.
DevNotes links to that dashboard but does not load or serve an experiment.
The old DevNotes Beta 3 loader is retired, and its prototype is preserved in
the DevNotes archive for historical verification.

## Boundary

The version 1 JSON draft is keyed by URL and capture viewport in the browser
profile. It is not a repository file or a cloud save. If Chrome blocks storage or the page has
changed, Devsigner reports that instead of silently replacing the saved draft.
**Exit** preserves it; **Reset** clears it. Use the runtime export for a
separate file before clearing browser data or sharing an experiment.

Named variants, accepted targets, responsive frames, source-code mutation, and
Binareyes handoff are out of scope. Devsigner does not read or alter the
DevNotes notebook.

The 19 December image-layer trial and version 2 experiment schema belong to
[Beta 2](BETA-2.md), not this checkpoint.
