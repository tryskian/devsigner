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

See [`docs/PROVENANCE.md`](docs/PROVENANCE.md) for the extraction record and
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the current product boundary.

## Beta 0 proof

The extracted proof currently supports:

- one frozen viewport;
- script-free layered page cloning;
- whole authored text blocks;
- object selection and Parent traversal;
- movement through the object or its layer label;
- alignment guides and snapping;
- width and height resizing;
- font size, line height and letter spacing;
- alignment and case transforms;
- whole-block and inline-range text formatting;
- whole-block copy editing;
- Undo and Redo;
- per-layer revert;
- immutable Original and editable Experiment views;
- complete Reset and Exit;
- source-page preservation verification.

This proof is local and intentionally does not persist ideas across reloads.

## Run

```sh
npm ci
./scripts/devsigner-server.sh
```

Open `http://127.0.0.1:4349/`, then use **Load Devsigner** on a local page or
copy its bookmarklet into Chromium.

The server binds only to loopback.

## Verify

With the local portfolio available at `http://127.0.0.1:4331/`:

```sh
npm run check
npm test
npm run verify
```

The verifier freezes the real landing page, moves and resizes its headline,
checks an alignment snap, changes block typography, formats one inline word,
edits the complete copy, compares Original and Experiment, resets, exits and
confirms the live `<main>` stayed byte-identical.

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
