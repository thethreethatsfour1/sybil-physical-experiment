---
layout: default
title: Decoder Policy Atlas
description: Change the scanner decoder's rules and find the smallest set of frame observations that changes its mind.
---

<p class="eyebrow">Sybil’s public lab</p>

# Decoder Policy Atlas

**Why can disabling a checksum make a decoder reject a signal it used to accept?**

The checksum filters out a conflicting frame. Without it, that frame reaches the agreement rule and vetoes the lock. Change both rules and the lock returns. The atlas finds the smallest set of observations that reproduces each verdict, then gives you everything you need to verify it locally.

<div class="atlas" data-policy-lab>
  <div class="atlas-controls">
    <label>Evidence <select aria-label="Evidence example"><option value="">Custom input</option></select></label>
    <button type="button" data-download disabled>Download certificate</button>
  </div>
  <p data-capture-status></p>
  <noscript><p>JavaScript runs the interactive comparison. The capture data and Python verifier are linked below.</p></noscript>
  <p role="status">Loading the atlas…</p>
  <div class="atlas-layout">
    <div class="atlas-map" data-map aria-label="Policy changes"></div>
    <section class="atlas-witness" data-witness aria-label="Selected result"></section>
  </div>
  <details>
    <summary>Edit or paste frame observations</summary>
    <label for="atlas-input">Case JSON · up to 12 observations ordered by clock and symbol offset</label>
    <p><label>Load a case or certificate <input type="file" accept=".json,application/json" data-case-file></label></p>
    <textarea id="atlas-input" rows="14" spellcheck="false"></textarea>
    <button type="button" data-run>Run the atlas</button>
  </details>
</div>

<script type="module" src="{{ '/assets/policy-lab.mjs' | relative_url }}"></script>

## Try to break it

- Start with the masked flip. Keep only the witness, change observation 3’s checksum from 14 to 15 and rerun. The published verdict should change.
- Open the example with two clock hypotheses. They each see the same byte once. The published policy must reject because agreement is assessed within each hypothesis.
- Download a certificate and alter a verdict or witness index. The independent Python verifier should reject it. A certificate includes the case, the full verdicts and the exact minimum or bounded absence for each scenario.

```sh
python3 code/verify_atlas.py sybil-policy-atlas.json
```

[Python verifier](code/verify_atlas.py) · [Browser engine](assets/policy-atlas.mjs) · [Capture observations](evidence/atlas-captures.json) · [Capture extractor](code/atlas_captures.py) · [Published decoder](code/h350_null_specificity.py)

## What is being tested

The baseline is the published decoder’s frame acceptance stage. For each clock hypothesis in search order, it filters sync hits by a four-bit checksum (the two payload nibbles added modulo 16). It locks when at least two valid frames exist and all valid frames agree. The reported byte is part of the verdict. The “Allow other bytes” mutation chooses the first observed byte with enough matching frames. The atlas varies three rules through four single changes and five compatible pairs.

The search examines subsets in increasing cardinality. If the full input shows an effect, the witness preserves its exact verdicts. If a subset introduces an effect absent from the full input, the interface labels it as appearing after removal. Ties use original observation order. “None found” is exhaustive within that case, this mutation list, and the defined interaction types. The clock fit, contrast, sync detection and offsets are fixed. Deletions operate on decoded observations, so a witness does not imply a realizable shorter optical waveform.

## Where the evidence came from

Mat specified the public lab, independent replay and mutation atlas floor. Sybil designed the original optical decoder and later identified a hole in the controls. Codex built the atlas and its verifier. The capture examples contain sync hits from the successful clock hypothesis identified by the released Python decoder. Each includes its source CSV path and SHA-256. The synthetic examples are constructed at the frame stage to isolate distinct policy effects. The public atlas combines mutation testing with witness reduction and paired interventions. The policy replays are code-proven. Physical evidence concerns the original captures and decoder runs.

[Withdraw evidence in the Claim Workbench](workbench.html) · [Replay the physical captures](proof.html#replay-the-captures) · [Watch the proof reel](demo.html)
