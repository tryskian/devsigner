# Layer noties — implementation kernel

23 December 2026 · local experiment annotation trial

- [x] Integrate a small note action into the selected-layer header, with the
  familiar direct note card, numbered layer markers and compact discovery.
- [x] Persist notes and their observed layer state with the experiment, separate
  from the reversible design operation history. Preserve note-only drafts,
  previous versions and referenced image evidence across export/import.
- [x] Verify note creation, cancellation, editing, marker tracking, replay,
  recovery, import, reset and unchanged live source.
- [x] Record the verified boundary and checkpoint for review.

## Design notes

Selection is already a useful act of pointing. The note action sits beside the
selected layer's heading so a designer need not enter another selection mode.
The note editor follows the DevNotes direct-textarea, Keep/Cancel rhythm. A
small numbered marker follows the layer; a compact list makes offscreen and
overlapping notes discoverable. No annotation drawing mode or service coupling
is needed yet.

The first Chrome visual check showed the new card could cover part of a large
selected heading. Its default placement now looks for available room around
the selected layer and existing panels before it overlaps the subject; manual
dragging remains available.

The note captures the state that prompted it, not just the layer's latest
position. If the layer changes, its marker stays attached but its note remains
anchored to the earlier observation. Notes are experiment-local evidence, not
design operations, and do not change the live page or the DevNotes notebook.

## Interaction and state

**+ Note** opens a small floating card in the current experiment rather than
requiring a second selection. The card has a direct textarea and a deliberate
Keep or Cancel action; it can be dragged aside or reset by double-clicking its
header. Numbered markers attach to the current visible geometry of their layer.
The small Notes disclosure lists all kept notes, including offscreen ones, and
offers an independent marker-visibility switch. The inspector's normal Hide
also hides note chrome. Editing an existing note changes its text, not its
original observed context. Deletion is an explicit two-step action; Reset
confirms before discarding kept notes along with the experiment.

Notes retain a capture-local stable ID and number, text, timestamps, layer
identity through the saved baseline, and the observed Original/Experiment view,
history cursor, layer state, viewport-relative geometry and scroll position.
The context is taken when opening a new card. If subsequent changes make the
current layer differ from that observation, the marker becomes outlined and the
card indicates Earlier state. This is not full-frame replay: a historical note
does not override the current experiment or imply a visual receipt of the page.

The record uses experiment schema version 3 when notes or their numbering state
are present. Existing version 1/2 records retain their meaning; ordinary drafts
without notes continue using version 2. Notes are separate from the reversible
operation log, so even a note-only draft saves, recovers and exports. Notes keep
the exact selected layer state, including any referenced Image asset, reachable
even after the corresponding operation is removed from history. Export includes
that asset's bytes, and independent import remaps them as it does other image
assets. Kept notes don't require a modified layer and aren't implicitly deleted
by Undo, Redo or Revert Layer.

## Verification

The isolated `npm run verify:noties` browser test passed in Google Chrome. It
checks cancelled drafts, a blocked exit with an unsaved note, Keep and edit,
numbered markers following live layer geometry, Earlier state, Original notes,
Undo/Redo, note-only export, index and marker visibility, replacement image
evidence after per-layer revert, reload recovery, independent import and remapped
assets, malformed-note schema/anchor rejection, deletion, confirmed reset, and
no live source changes. It also checks that the default card placement leaves
both the selected layer and inspector unobstructed when room exists.

`npm run check`, `npm test` and all seven existing browser verification suites
passed (`verify`, `verify:images`, `verify:css`, `verify:export`,
`verify:recovery`, `verify:cutout`, `verify:fonts`). In the ordinary Chrome
profile, an isolated portfolio capture opened the card directly from its
masthead, kept a demonstration note, showed numbered marker 01, and reported
Saved locally. No existing user experiment was changed.

This is a first local Devsigner note capability, awaiting visual/product review.
DevNotes' native live-page notebook, replies, drawing tools, multi-region
selections, snapshots, and cross-tool handoff remain separate future kernels.
