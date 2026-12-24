# Font-aware typography — implementation kernel

23 December 2026 · Implemented on the Beta 2 baseline

## Scope

- [x] Discover declared font families, style and weight descriptors in the frozen
  page. Distinguish declared availability from exact rendered glyph/face identity.
- [x] Add weight and style controls to the existing text inspector, with precise
  values, live preview and reversible block and selected-range formatting.
- [x] Verify declared static and variable faces, italic matching, unknown-face
  fallback, history, import/export and unchanged live source.
- [x] Record the tested boundary and checkpoint for review.

## Working design notes

The font control should behave like a typographic decision, not a generic Bold
switch. The number is the durable value; the style is an independent choice.
A continuous slider belongs to a declared weight range, while a static family
needs a list of available weights. If the browser cannot describe the family,
keep precise CSS editing available without pretending to know the installed
face. Do not add a font library, request local-font permissions or change the
source page.

The inspector reads the selected text's CSS family and the frozen document's
`FontFaceSet` descriptors, including not-yet-loaded declared faces. A range
declared by the family gets a slider with a numeric field; discrete weights
get a selector. When the browser reports no usable descriptors, the numeric
field remains available and the status explicitly says face availability is
unverified. Conventional weight labels describe CSS values, not extracted
OpenType named instances or a claim about the exact glyph-rendering face.

Choosing style preserves the weight when the new style declares it; if not,
it selects the nearest declared weight and reports the adjustment. An absent
italic declaration does not become a synthetic italic through the face-aware
control. Inline CSS still permits deliberate fallback styling. Changing weight
also updates an explicitly present `wght` axis, preserving other axes. Changing
style releases only explicit `ital`/`slnt` overrides so the chosen CSS style can
select its face. This keeps the user's independent optical and other variation
settings intact.

The live weight preview does not enter the operation history or browser storage
until release. A selected range is formatted through precise scoped spans, not
generic Bold/Italic markup. A cancelled slider restores the exact previous HTML,
style and selection; a later edit keeps the same selected characters addressable.
Existing typed copy is committed separately before applying formatting so neither
decision is lost when replayed.

Implementation reference: [FontFace descriptors](https://developer.mozilla.org/en-US/docs/Web/API/FontFace),
[declared weight ranges](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40font-face/font-weight),
and [explicit variation settings](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-variation-settings).

## Verification and checkpoint

- `verify:fonts` ran in Google Chrome with the existing portfolio's locally
  available Inter WOFF2 (declared 100–900) and actual local Arial regular, bold
  and italic faces. It checked font loading, discrete and variable options,
  pointer-drag preview and one history operation, cancellation including inline
  range restoration, fractional input, italic matching and nearest weight,
  unknown-face CSS fallback, weight/style axis handling, typed copy followed by
  partial and cross-markup formatting, Original, Undo/Redo, JSON export,
  independent import, draft recovery and unchanged live source.
- `npm run check`, `npm test`, and the existing `verify`, `verify:images`,
  `verify:css`, `verify:export`, `verify:recovery` and `verify:cutout` passed.
  The general geometry verifier passes on its established reference page at
  port 4331. Its positional assertion on the newer portfolio masthead at port
  4342 fails identically with the previous runtime; it is not a new font-control
  regression. A separate native Chrome check on that masthead succeeded.
- In the normal Chrome profile, the isolated portfolio review resolved the
  masthead declaration to Libre Franklin, normal, with available weights 500,
  600 and 700. Switching 500 Medium to 600 Semibold updated both the text and
  inspector, and Reset restored 500 with no trial saved. Existing drafts were
  left alone.

Included in [Beta 3](../BETA-3.md) through PR #8. Exact installed-face inventories,
per-glyph resolved font identity, custom variation-axis controls, and discovery
of fonts dynamically registered by removed page scripts remain out of scope.
