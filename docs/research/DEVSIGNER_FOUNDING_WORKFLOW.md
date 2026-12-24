<!-- @format -->

# Devsigner founding workflow

| Field | Value |
| --- | --- |
| Category | `case` |
| Status | `supported` |
| Sources | 8 October 2026 Codex conversation, DevNotes incubation proof, standalone extraction |
| Owns | Why direct manipulation needed a separate tool, and what the first proof established |

## Question

How could Krystian try a change against the site she was actually looking at,
without asking a collaborator to implement it just to find out if it worked?

## The correction that defined the tool

Krystian wanted to move things, resize them and change copy herself. The point
was to be able to say “let's go back to what we had before” without having to
send the experiment through another implementation cycle. The agent first
proposed temporary edits on the live page. When the conversation turned to
mapping, it mistook the Sketchiebook analogy for a request to lasso a region.
Krystian rejected the lasso as the interaction: she wanted to move, resize and
edit an object directly.

She then specified the medium: “like what devnotes currently is: an overlay”
and “just a frozen snapshot of the page with every element” (record 11245).
The rendered page supplied the starting point. The overlay preserved its
meaningful elements as selectable layers instead of flattening them into a
screenshot. Exploration took place on that copy, not in the running page.

```mermaid
flowchart LR
    PAGE["Rendered viewport"] --> FRAME["Frozen layered overlay"]
    FRAME --> ORIGINAL["Immutable Original"]
    FRAME --> TRIAL["Move, resize or edit a layer"]
    ORIGINAL --> COMPARE["Compare the two states"]
    TRIAL --> COMPARE
    COMPARE --> JUDGE["Human decides if the change works"]
```

## What the proof established

The first proof froze one portfolio viewport and treated the headline as one
editable layer. It could move, resize and reflow that layer, change its copy and
formatting, compare it with Original, then revert and exit. The verifier checked
that the live page's `<main>` was unchanged. The proof established a place to
test the design before implementation. It didn't establish responsive behaviour
for the eventual site or an automatic path from a trial to source code.

That distinction also settled the product split. DevNotes could keep doing its
job: preserve an observation attached to the live page. Devsigner would hold
something different: a visual experiment that didn't require changing the site.
Krystian asked for a separate repository and an eventual package in the SDK.

## Source evidence

The original conversation and precise source coordinates remain in the private
Toolinko research corpus. The record numbers below identify passages within
that preserved source; the public repository retains the product interpretation
and verified proof, not the private conversation locator.

| Source | What it establishes |
| --- | --- |
| Original Codex conversation, records 11180–11271 | Reversible trial, the live-edit and lasso proposals, and Krystian's frozen-overlay correction |
| Same rollout, records 12406–12468 and 12688–12693 | The split from live markup, the working name, the independent repository and authorship of the method |
| [Provenance](../PROVENANCE.md) and [Beta 0 proof](../BETA-0.md) | DevNotes Beta 3 incubated the tool; Beta 0 extracted and verified the standalone proof |
| [Beta 1](../BETA-1.md) | The standalone version adds local persistence and export. It is not DevNotes Beta 3. |
| [Beta 2](../BETA-2.md) | The 19 December image-layer trial extends the same interaction to image material and presentation. |

The [Beta 3 record](../BETA-3.md) follows that lineage through material-aware
controls and experiment-local notes.

The founding discussion proposed an accepted target for implementation and
later Binareyes verification. Those are design directions, not results of the
first proof or capabilities of the current export. See the
[end-to-end workflow](DEVSIGNER_END_TO_END_WORKFLOW.md) for what ships now.
