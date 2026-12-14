# Devsigner

**Try the shape before code.**

Devsigner freezes a rendered page into a reversible layered overlay. It lets a
person move, resize and format captured elements, compare an immutable Original
with an Experiment, then reset or exit without changing the live page or its
repository.

`Devsigner` is a provisional working name.

## Origin

Devsigner emerged from the DevNotes Beta 3 frozen-canvas experiment on
8 October 2026.

Krystian wanted to manipulate a real rendered interface before asking a coding
agent to implement each small visual experiment. The concept became precise
through a sequence of corrections:

1. not a more elaborate annotation system;
2. not live DOM authoring;
3. not a lasso-first mapping tool;
4. a frozen overlay of the current page whose meaningful rendered elements
   remain independently editable;
5. direct movement, resizing, text formatting and reversible comparison before
   implementation;
6. an accepted target that can eventually be handed to a coding agent and
   verified by Binareyes.

DevNotes remains the live markup notebook. Devsigner becomes the separate
direct-manipulation instrument.

The incubation proof is preserved in `tryskian/devnotes`:

| Commit | Incubation step |
| --- | --- |
| [`c354db5`](https://github.com/tryskian/devnotes/commit/c354db5) | Frozen canvas, layers, movement, resizing, Original and Experiment |
| [`304876a`](https://github.com/tryskian/devnotes/commit/304876a) | Whole text blocks, typography controls and alignment guides |
| [`f8c21fa`](https://github.com/tryskian/devnotes/commit/f8c21fa) | Inline word and phrase formatting |

See [`docs/PROVENANCE.md`](docs/PROVENANCE.md) for the extraction and Beta 1
lineage, and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the current
product boundary.

## Beta 1

Beta 1 makes Devsigner the active home for the frozen-canvas improvements that
continued in DevNotes' retained Beta 3 proof. It supports:

- one frozen viewport;
- script-free layered page cloning;
- whole authored text blocks;
- object selection and Parent traversal;
- movement through the object or its layer label;
- alignment guides and snapping;
- width and height resizing;
- a draggable toolbar and inspector that can each be hidden and restored;
- font size, line height and letter spacing;
- small and large font-size steps;
- alignment and case transforms;
- whole-block and inline-range text formatting;
- whole-block copy editing;
- reading computed CSS and applying or removing inline declarations;
- a native pointer inside frozen pages that hide the browser cursor;
- Undo and Redo;
- per-layer revert;
- immutable Original and editable Experiment views;
- browser-local experiment autosave and JSON export;
- complete Reset and Exit;
- source-page preservation verification.

Beta 0 remains the initial extracted proof, recorded in [`docs/BETA-0.md`](docs/BETA-0.md).
See [`docs/BETA-1.md`](docs/BETA-1.md) for the Beta 1 boundary.

## Run

```sh
npm ci
npm run dev
```

The server binds only to loopback. On macOS, use
`./scripts/devsigner-server.sh` instead to start or reuse a background server.

Open `http://127.0.0.1:4349/`, then use **Load Devsigner** on a local page or
copy its bookmarklet into Google Chrome. To resume a draft, reopen the same
page in the same browser profile and viewport, then click **Load Devsigner**.
Use **Export JSON** in the inspector to download the operations for handoff,
or call `window.__devsigner.exportJSON()`. **Exit** keeps the saved draft;
**Reset** clears it.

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

## Package boundary

The provisional package identity is:

```text
@toolinko/devsigner
```

The package is private and unpublished during incubation. In the eventual
Toolinko SDK, Devsigner can remain independently versioned while exposing a
small import and handoff surface.

## Product family

```text
DevNotes    observe and communicate
Devsigner   manipulate and discover
Beable      implement the accepted target
Binareyes   verify that it landed
```

No automatic source-code mutation is part of the current product boundary.
