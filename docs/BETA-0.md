# Beta 0

Date: 8 October 2026
Status: standalone extracted proof

## Verified interaction

The verifier exercises the live portfolio landing at 1440 by 900:

1. Freeze the page.
2. Select the authored headline as one layer.
3. Move it and verify an alignment snap.
4. Resize its text box.
5. Change block-level text formatting.
6. Bold only the word `research` through a native inline range.
7. Replace the headline copy.
8. Compare Original and Experiment.
9. Reset and exit.
10. Confirm the live `<main>` is byte-identical.

Verified operation types:

```text
move-layer
resize-layer
format-text
format-inline-text
edit-copy
```

## Deliberate limits

Beta 0 does not yet save ideas, persist operations across reloads, capture
accepted targets, generate source changes or invoke Binareyes. It proves the
medium and repository boundary first.
