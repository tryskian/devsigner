# Background removal — implementation kernel

23 December 2026 · Implemented on the Beta 2 baseline

## Scope

Take the verified Mac-local foreground mask proof into the existing selected-image
experiment. The current raster, frame, crop and history must survive cancellation,
and a kept result must be one reversible material operation with exact PNG bytes.
No DevNotes integration, responsive capture work or general inspector redesign.

- [x] Processor and permission boundary: bounded bytes in, transparent PNG out;
  explicit local authorization and no permissive processing CORS.
- [x] Image interaction: acquire the visible source, preview in the existing frame,
  then Keep or Cancel; protect against stale selection, history or view changes.
- [x] Verify real Vision output, permission denial, cancellation and browser history,
  export and independent import; check all existing Beta 2 verifiers.
- [x] Document the tested boundary and keep the branch ready for review.

## Working notes

The protected processing window should make clear that this is a material change,
not another presentation slider. It belongs to Devsigner's localhost origin so
even a page that loads the public bookmarklet cannot silently invoke Vision.
Keep the existing inspector familiar: the user can see the proposed material in
the original frame before deciding whether it belongs in the experiment.

The first implementation places Remove background directly under Replace image.
It opens a deliberately small local permission window; once the cutout comes back,
the work stays in the familiar editing canvas rather than a separate image editor.
The Keep/Cancel pair is revealed only during review. I chose Keep (rather than
Apply) because producing a derivative and deciding it belongs in the composition
are different actions. While a trial is active, exporting and competing edits
are guarded; selecting another layer, changing view/history or exiting discards it.

## Verification and checkpoint

- A local 1536 × 1024 SoundStudio raster produced a same-dimension RGBA PNG with
  transparency through Apple Vision. Foreground quality remains a visual judgment;
  the mask may omit detached details or mishandle translucent material.
- The dedicated browser verifier passed in Google Chrome with that raster: explicit
  authorization; local file fallback for an unreadable cross-origin source; cancellation;
  unchanged storage before Keep; one material operation after Keep; preserved frame,
  crop and filters; Original and Experiment; Undo and Redo; exact PNG bytes in export;
  independent JSON import and draft recovery. The live source was unchanged.
- The permission/validation tests, `npm run check`, `npm test`, Swift type checking,
  and the five existing browser verifiers (`verify`, `verify:images`, `verify:css`,
  `verify:export`, `verify:recovery`) passed.
- The established local server was restarted and reported supported capability.
  The refreshed bookmarklet loaded in the ordinary Chrome profile; the cutout trial
  itself was verified in an isolated Chrome session to avoid editing existing drafts.

Included in [Beta 3](../BETA-3.md) through PR #8. Krystian reviewed cutouts
on fluted glass and the SoundStudio device. Broader mask quality remains open.
