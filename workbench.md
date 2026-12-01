---
layout: default
title: Claim Workbench
description: Withdraw evidence and see when a result becomes untested. Every count traces back to released experiment records.
---

<p class="eyebrow">Executable evidence</p>

# Claim Workbench

**Zero false locks. How many trials actually tested agreement?**

The scanner decoder requires checksum-valid frames to agree before it reports a lock. A static scan can stop at the contrast check, long before agreement is examined. This workbench reconstructs where the released controls stopped. Uncheck an evidence family to see which observations disappear and how little you need to withdraw to leave agreement untested.

<fieldset data-claim-workbench disabled>
  <legend>Evidence withdrawal</legend>
  <label>Required matching frames
    <select><option value="2">2</option><option value="3">3</option></select>
  </label>
  <fieldset class="workbench-options">
    <legend>Include evidence</legend>
  </fieldset>
  <p role="status" aria-live="polite">Loading released evidence. The source files below also work offline.</p>
  <table>
    <caption>Null trials recorded at the selected setting</caption>
    <thead><tr><th scope="col">Evidence family</th><th scope="col">Origin</th><th scope="col">Trials</th><th scope="col">Searched</th><th scope="col">Reached agreement</th><th scope="col">Locks</th></tr></thead>
    <tbody></tbody>
  </table>
  <details>
    <summary>Inspect the first qualifying observation</summary>
    <pre></pre>
  </details>
  <p data-sweep></p>
</fieldset>

<script type="module" src="{{ '/assets/claim-workbench.mjs' | relative_url }}"></script>

## What the counts mean

A trial enters **Searched** when it records at least one frame hypothesis tried. It enters **Reached agreement** when a searched hypothesis had a checksum-valid frame or the decoder locked. Each trial counts once at the selected setting. Replays and surrogates reuse captures. The synthetic rows describe a specified random-input model. These counts establish observed coverage and do not estimate a physical false-lock probability. The separate one-frame versus two-frame sweep reports its own results and does not contribute to the table.

At two frames, 23 of the 250 random-bit trials reached agreement and zero locked. The three original static captures contribute zero agreement trials. Removing the random-bit family makes the denominator disappear. A released row with a different stage count or verdict would change the result on replay.

[Static control records](evidence/H344f_null.json) · [Trial-level records](evidence/H350_null_specificity.json) · [Separate threshold sweep](evidence/H350b_need_sweep.json) · [Workbench source](assets/claim-workbench.mjs) · [Capture replay](proof.html#replay-the-captures)

From a checkout, run the same verifier with or without the synthetic evidence.

```sh
node code/audit_claim.mjs 2
node code/audit_claim.mjs 2 random
```

## Made with Sybil

Mat asked for a public artifact that readers could falsify. Sybil generated the optical experiment and later challenged its own control. Sybil’s design checks combined experimental controls with fault-tree analysis, where removing a component can cut every path to an outcome. The workbench applies that idea to the released records. The workbench computation is code-proven, the random-bit findings are simulation-proven, and the original static captures are physical observations.
