# Architecture

Date: 13 December 2026
Status: Devsigner Beta 1 frozen-canvas proof

## Kernel

Devsigner is a local overlay that freezes one rendered viewport into an
editable layered frame. The live page stays untouched underneath.

```mermaid
flowchart LR
    Page[Live page] -->|Freeze viewport| Frame[Layered frozen frame]
    Frame --> Original[Immutable Original]
    Frame --> Idea[Editable Experiment]
    Idea -->|Move resize format edit| Idea
    Idea -->|Reset| Original
    Idea -->|Future: accept| Target[Implementation target]
    Target --> Beable[Coding agent]
    Beable --> Binareyes[Visual verification]
```

## Runtime

The loopback server exposes:

- `/`: dashboard and bookmarklet;
- `/health`: service identity;
- `/devsigner.js`: injected frozen-canvas runtime.

The runtime clones the current document into a script-free same-origin iframe,
pauses CSS animation and transitions, indexes meaningful visible elements and
places all controls outside the frozen frame in a Shadow DOM overlay. The
toolbar and inspector move independently and can be hidden without changing
the frame. The inspector reads computed CSS and records inline CSS changes as
reversible operations.

## Current state

```text
Original frame
    immutable layer states

Experiment
    ordered semantic operations
    history cursor
    selected layer
```

Every operation records complete before and after layer state. Original replays
zero operations. Experiment replays operations through the history cursor.
Devsigner serializes the history, cursor, and affected-layer baselines to a
versioned JSON record in the page origin's browser storage, keyed by URL and
capture viewport. It compares the captured layer paths and originals before
replaying. A stale tab cannot overwrite a draft changed in another tab.
**Export JSON** in the inspector and the `window.__devsigner.exportJSON()`
runtime method download that record; the loopback server does not store it.

## Layer selection

Authored text blocks remain whole layers even when their markup contains inline
word or phrase spans. A text range inside the layer may receive inline
formatting without promoting individual words into canvas objects.

Ancestors and descendants are excluded from each other's alignment candidates.

## Source boundary

The injected runtime adds and removes only the top-level Devsigner host in the
live document. All editing occurs in the frozen iframe clone. Exit removes the
host and leaves the source page unchanged. DevNotes Beta 3 remains the
incubation proof; future frozen-canvas changes belong here.

## Future package surface

The package may eventually expose:

```ts
freezePage(options)
createIdea(frame)
exportAcceptedTarget(idea)
```

These are directional names, not a stable API contract.
