# Devsigner backlog

Updated: 24 December 2026

This records directions from the 22 December working review and later feature proposals.
The original annotated review remains in the private DevNotes notebook. Note
numbers below are navigation references, not public copies of private notes.

## Working order

The [Beta 3 milestone](BETA-3.md) records the completed work: background
removal (Note 09), font-aware typography and experiment-local layer notes.
The original DevNotes numbering below is independent of DEVsigner’s note markers.

1. Explore a design handoff that captures final rendered geometry and computed
   values alongside the operation history. A saved experiment is not approval.
2. Explore further DevNotes interactions individually: groups, arrows, whitespace
   and text selections, replies, experiment-level notes and an explicit handoff
   from a live observation to a frozen layer. Keep the two records distinct.
3. Refine the inspector once the feature set is clearer.

These are directions for review, not implementation commitments.

## Inspector refinement — queued

- Note 01: give the indicated layer/level indicator a hand cursor and
  double-click reset. Confirm the precise control and reset target from the
  marked selection before implementation.
- Notes 02–03: remove the redundant dividers and place the quiet layer number
  alongside the class heading.
- Note 05: add a tooltip at the annotated control; confirm its target and copy.
- Note 08: remove the annotated redundant element, once its target is confirmed.
- Note 10: move the marked technical control into a collapsible advanced drawer;
  retain access to its functionality.

## Image inspector — queued separately

- Note 04: separate X and Y position inputs, preserving existing CSS and crop
  semantics; use a small proportion-lock control within the content/geometry area.
- Note 06: expose a copy-source action on hover or keyboard focus of the Image
  heading. Clarify what is copied for a URL, a replacement asset or a local file;
  browsers must not imply knowledge of an unavailable absolute path.
- Note 07: pair Replace and Reposition buttons while retaining double-click
  framing, reversible history and the existing filters.

Keep the inspector familiar and compact. General polish remains deferred.
