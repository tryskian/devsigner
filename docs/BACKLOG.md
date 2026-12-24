# Devsigner backlog

Updated: 23 December 2026

This records directions from the 22 December working review and later feature proposals.
The original annotated review remains in the private DevNotes notebook. Note
numbers below are navigation references, not public copies of private notes.

## Working order

Prioritize feature implementation before inspector polish:

1. Integrate the isolated background-removal proof into the reversible image workflow.
2. Explore a design-handoff record of final rendered geometry and computed values alongside the operation history.
3. Explore individual DevNotes annotation capabilities through explicit handoffs, preserving the tool ownership boundary.
4. Refine the inspector around the implemented capabilities.

The feature directions still require their own scoped implementation decisions;
the queued inspector refinements below remain deferred until then.

## Layer notes — integrated local trial, pending review (23 December)

The first DevNotes-inspired capability is a small note card on an already-selected
layer, with numbered moving markers and a compact discovery drawer. Notes are
experiment-local and preserve the state that prompted the observation. Grouped
regions, arrows, whitespace annotations, reply threads, full-frame experiment
notes and explicit live-notebook handoffs remain separate follow-up kernels.
See the [implementation record](research/DEVSIGNER_LAYER_NOTIES.md).

## Font-aware typography — integrated local trial, pending review (23 December)

Make formatting reflect the selected text's actual typeface and available font
faces, rather than treating Bold and Italic as generic toggles. The current
whole-block Bold control switches between 400 and 700; extend that ability to
choose and inspect precise weight values.

- Show the current font family, weight (numeric value and face name where
  known), and style. Offer a weight slider for a verified variable weight range,
  or snap to the available styles of a static font family.
- Selecting Italic should resolve to the authentic italic face or supported
  variation at the chosen weight where available, updating the displayed font
  state. Keep weight and style independently adjustable; do not silently claim
  a synthetic italic or an unavailable face is an actual font variant.
- Investigate how reliably the frozen page can discover supported faces and
  variable axes, including unavailable or inaccessible font metadata. Retain
  free-form CSS and distinguish requested values from resolved font information
  when the latter cannot be established.
- Preserve whole-block and selected-word/phrase formatting, reversible live
  preview, one history operation per completed adjustment, and exact CSS
  values in saved and exported experiments.

The first feature kernel is implemented and verified locally. See the
[implementation record](research/DEVSIGNER_FONT_AWARE_TYPOGRAPHY.md) for the
observed browser behavior and remaining font discovery limits. Design and
product acceptance remain open; general inspector restyling is still deferred.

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

Keep the inspector familiar and compact. These changes are not prerequisites
for the background-removal feasibility investigation and are not approved for
implementation in the current kernel.

## Background removal — integrated local trial, pending review

Note 09 asks whether background removal can be available for the selected image.
This is a material transformation, unlike CSS brightness/contrast or framing.
The original and current replacement must remain intact until a new cutout is
explicitly accepted. Start with an inspectable transparent raster derivative,
not changes to the live page, source file or capture geometry.

See [background-removal feasibility](research/DEVSIGNER_BACKGROUND_REMOVAL_EXPLORATION.md).
The [implementation record](research/DEVSIGNER_BACKGROUND_REMOVAL_IMPLEMENTATION.md)
tracks the integrated, tested local trial; acceptance remains separate.
