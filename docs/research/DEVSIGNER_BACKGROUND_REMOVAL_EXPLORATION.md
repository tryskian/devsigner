# Background removal — feasibility

Date: 22 December 2026

Status: verified isolated proof; not integrated or accepted as a Beta 2 feature

23 December follow-up: the first local integration is recorded separately in
[the implementation record](DEVSIGNER_BACKGROUND_REMOVAL_IMPLEMENTATION.md).
This document retains the original proof and its historical boundaries.

## Question

Can a designer remove the background of the selected image while continuing to
explore the surrounding composition, preserving the source and existing frame?

Background removal changes image material: the output is a raster with an
alpha channel, not a CSS filter or a change to the element's background style.

## Isolated local proof

Apple Vision's [foreground instance mask request](https://developer.apple.com/documentation/vision/vngenerateforegroundinstancemaskrequest)
detected foreground subjects on the development Mac (macOS 26.6.2). Its
[instance mask observation](https://developer.apple.com/documentation/vision/vninstancemaskobservation/generatescaledmaskforimage%28forinstances%3Afrom%3A%29)
provided a masked image without cropping to the subject bounds. A standalone
Swift/Core Image probe wrote full-size RGBA PNGs. No service endpoint, browser
control, model download or cloud image upload was involved in that probe.

| Input | Output dimensions | Foreground instances | Process and PNG write |
| --- | --- | ---: | ---: |
| Motion Studio conceptual object | 1672 × 941 | 1 | 2.28 s |
| SoundStudio conceptual object | 1536 × 1024 | 1 | 0.20 s |

Both decoded PNGs contained fully transparent, partially transparent and fully
opaque pixels, at the corresponding original dimensions. These timings are two
individual observations, excluding compiler startup, not performance guarantees.

Visual inspection found the solid rectangular body of Motion Studio was
isolated well, but its detached orange disc was lost. SoundStudio's glass and
aluminium silhouette was largely retained; thin edge fringe remains and the
original glass reflections are baked into the source. This is a subject mask,
not a reconstruction of physically correct transparent or refractive material.
The results are experimental derivatives; neither original was changed or
selected for portfolio use. The probe and image outputs are retained in an
ignored `.local/background-removal-2026-12-22.*` working directory.

## Fit with the existing runtime

An isolated browser proof used the actual SoundStudio PNG as a normal
**Replace image** file. The current Devsigner implementation:

- retained its source dimensions and rendered frame;
- displayed the PNG's transparent background and opaque foreground;
- restored each state through Original/Experiment and Undo/Redo;
- embedded the exact PNG bytes in JSON export and reopened the saved draft;
- left the live document unchanged, with no browser errors.

No production runtime changes were required for that result. The missing
operation is producing and reviewing a cutout from the currently selected
image, not a new asset storage or rendering architecture.

## Candidate integration, pending direction

For the first Mac-local implementation:

1. Select a rendered raster `img`. An explicit **Remove background** action
   obtains its current source bytes (an existing replacement asset, or a
   browser-readable original). If the browser cannot read a remote source,
   request a local file rather than bypassing its access restrictions.
2. A bounded, explicitly authorised local processor returns a PNG with alpha
   at its original pixel dimensions. Show progress and prevent stale results
   from applying after a selection, view or history change.
3. Preview the proposed result in the existing frame. Keep or cancel; keeping
   commits one reversible image-material operation and stores a new asset ID.
   Undo and Original must restore the preceding asset; export must carry the
   actual derived bytes rather than require rerunning the model.

The existing Devsigner loopback server is a GET-only script/dashboard service.
Do not extend its permissive read CORS policy to an unrestricted processing
endpoint. Any future processor must validate origin and explicit access,
restrict input to bounded image bytes, enforce decode/pixel and processing
limits, avoid arbitrary path or URL retrieval, and retain no unnecessary
private image data. The Mac capability should be feature-detected; other
platforms should retain normal replacement when unavailable.

## Alternatives later

A [browser-based segmentation library](https://github.com/imgly/background-removal-js)
could remove the macOS dependency, but introduces inference assets, browser
performance and licence considerations. A separate [rembg](https://github.com/danielgatis/rembg)
local worker provides additional models, with independent model-weight licence
and setup considerations. Neither was installed or evaluated in this probe.

## Boundary

Local generation and asset-path compatibility are demonstrated. Integrated
source acquisition, authorisation, cancellation, preview/acceptance,
multi-subject accuracy and non-Mac support remain open. Do not present the
standalone cutouts as a shipped feature.
