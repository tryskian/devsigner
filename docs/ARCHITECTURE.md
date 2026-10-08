# Architecture

Date: 8 October 2026
Status: extracted Beta 0 proof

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
places all controls outside the frozen frame in a Shadow DOM overlay.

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

## Layer selection

Authored text blocks remain whole layers even when their markup contains inline
word or phrase spans. A text range inside the layer may receive inline
formatting without promoting individual words into canvas objects.

Ancestors and descendants are excluded from each other's alignment candidates.

## Source boundary

The injected runtime adds and removes only the top-level Devsigner host in the
live document. All editing occurs in the frozen iframe clone. Exit removes the
host and leaves the source page unchanged.

## Future package surface

The package may eventually expose:

```ts
freezePage(options)
createIdea(frame)
exportAcceptedTarget(idea)
```

These are directional names, not a stable API contract.
