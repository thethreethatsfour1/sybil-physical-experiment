---
layout: default
title: Ancestry
description: Two labs, two certificates, one master correction underneath. Ancestry tells you which of your comparison results are genuinely independent evidence — free, in your browser.
---

<p class="eyebrow">A free local independence audit for measurement comparisons</p>

# Ancestry

## Your two results agree. Were they ever allowed to disagree?

Interlaboratory comparisons, proficiency testing, supplier acceptance, round-robins and
second-opinion remeasurements all rest on one assumption: that the results being compared are
**independent evidence** of each other. Money is spent on that assumption — accreditation,
travelling standards, witness testing, requalification campaigns.

The assumption fails quietly. A travelling standard, a shared master correction, a common
calibration certificate, a single national-institute chain upstream of both labs — any of these
makes two results move together. The comparison still *looks* complete: the graph is connected,
every reference has its own serial number, and the combined uncertainty is inside budget.

> Ancestry asks the narrow question: **given where your corrections actually came from, which
> comparison pairs are independent evidence and which are the same evidence twice?**

Everything below runs locally in your browser. No login, no API key, nothing uploaded.

### The ledger is the argument — and the only move that matters is on a column.

Rows are comparisons. Columns are calibration **sources** — the corrections, certificates and
repeatability terms underneath. A cell is the signed loading of that source into that comparison.
**Two comparisons are independent exactly when they share no column.**

That is why the primary act here is on a column header, not on a node or an edge. Press **fork**
and the second comparison draws its own correction. Everything else you can reach — renaming a
serial, moving the budget, rescaling a loading, redrawing the graph — leaves independence exactly
where it was. Try to break that.

<div data-ancestry>
  <p data-presets class="anc-presets"></p>
  <div data-ledger><p>Loading the ledger…</p></div>
  <p class="bench-verdict" data-verdict></p>
  <ul class="anc-pairs" data-pairs></ul>
  <p role="status" aria-live="polite" data-status></p>

  <h3>The conventional routes to an independence claim, running live</h3>
  <p>These four are what a lab actually has to hand. They run on whatever is in the ledger above.
  Where one <strong>clears</strong> a comparison the ledger says is coupled, it has been caught —
  and that is this page's own prior-art reduction, executable rather than footnoted.</p>
  <div data-controls></div>

  <h3>The certificate, and a verifier that does not trust it</h3>
  <p>A certificate names which comparison pairs are independent under the source assignment you
  declared, with a digest over that payload. Press <strong>Overclaim</strong> to widen the
  independence claim to the coupled pairs, then <strong>Verify</strong>: the verifier re-derives
  the verdict from the loadings the certificate itself carries, so a rewritten payload fails even
  with its digest recomputed over it.</p>
  <p>
    <button type="button" data-verify>Verify</button>
    <button type="button" data-tamper>Overclaim independence</button>
  </p>
  <textarea data-certificate rows="14" spellcheck="false" aria-label="independence certificate"></textarea>
  <p role="status" aria-live="polite" data-cert-status></p>
  <p>The same check offline, with no browser:
  <code>node code/verify_ancestry.mjs cert.json</code>, and
  <code>node code/verify_ancestry.mjs --self-test</code> for the mutant set.</p>
</div>

## What was measured, not asserted

The default ledger is a frozen two-comparison case: one master correction loaded **+2** into both
comparisons, one repeatability term of **+1** each, against a declared variance target of **12 nm²**.

**The four arms.** Combined variance is **18, 10, 18, 2 nm²** for a shared correction, a genuine
fork, renamed serials over the same correction, and the shared correction entering with the
opposite sign. A **diagonal-only** calculation — root-sum-square under an assumption of
independence, which is what a spreadsheet does when nobody writes the covariance terms down —
returns **10 nm² in all four**. Covariances are **+4, 0, +4, −4**. Checked against the full-matrix
moments over all **16** source sign assignments, which agree exactly.

**The two traps worth the visit.**

- *Renaming is not forking.* New serial numbers on the two references leave the combined variance
  at **18 nm²**. Physical distinctness of the artefact is not independence of the correction
  applied to it.
- *Being inside budget is not independence.* Flip the shared correction's sign and the combined
  variance falls to **2 nm²** — comfortably inside the 12 nm² target — while the covariance is
  **−4**. Meeting a variance target cannot certify an independent comparison. In that arm **all
  four** conventional routes clear it.

**The claim about the interface, enumerated.** From the shared state,
`scripts/ops/bench/ancestry_move_instrument.mjs` walks the single-move action space using this
page's own model as its oracle: **43 live moves** (60 enumerated, 17 discarded as no-ops).

| Move class | Live moves | Created independence | Manufactured a false clearance |
|---|---:|---:|---:|
| Rename a reference serial | 6 | 0 | 0 |
| Move the declared target | 9 | 0 | 3 |
| Redraw the comparison graph | 3 | 0 | 0 |
| Rescale a loading, keeping it non-zero | 20 | 0 | 8 |
| **Operate on a column** | **5** | **4** | 0 |

So the claim holds: **0 of 38** non-column moves create independence, and the negative control is
satisfied — **4** column moves do, so the claim is true rather than vacuous. The fifth column
move, *adding* a second shared column, correctly does not.

The other column of that table is the uncomfortable one. **11 of 43 live moves (25.6%)** newly
clear a conventional independence route while the pair stays coupled — all eleven through the
variance-target route, 3 by moving the budget and 8 by rescaling a magnitude. And before the
visitor does anything at all, **3 of the 4** routes already clear a comparison that shares its
master correction: connectivity, diagonal-only propagation, and distinct serials.

## Novelty: none claimed

The method here is ordinary and the prior art is strong. What is free is the access, not the
method.

| Established work | What it already covers |
|---|---|
| [GUM / JCGM 100](https://www.bipm.org/en/committees/jc/jcgm/publications) | Shared-input propagation and correlated uncertainty. This page's arithmetic is this. |
| [ISO/IEC 17043](https://www.iso.org/standard/80864.html) | Proficiency testing scheme design and interlaboratory comparison. |
| [NIST drift-elimination designs](https://www.itl.nist.gov/div898/handbook/mpc/section3/mpc342.htm) | Check standards, master blocks and designs that cancel comparator drift. |
| [Optimal designs for correlated observations](https://arxiv.org/abs/1511.01881) | Choosing measurements under a known covariance structure. |
| [EURAMET comparison protocols](https://www.bipm.org/kcdb/comparison/doc/download/1855/EURAMET.L-S2.2.n01_technical_protocol_ver.1.0.pdf) | Travelling standards and prescribed handling through participating labs. |
| [PTB digital calibration certificates](https://www.ptb.de/cms/fileadmin/internet/forschung_entwicklung/digitalisierung/digital_calibration_certificate.pdf) | Machine-readable certificates and uncertainty transport. |
| [Error separation and reversal](https://www.sciencedirect.com/science/article/pii/S0007850607605150) | Changing observation sensitivities so measurements can separate errors. |

A research round on 2026-12-02 tried to find a mechanism here that these do not already contain,
and **failed**: its own conclusion, recorded verbatim in the engineering receipts behind this
programme, was "Capability publication gate — failed", because full-covariance design already
absorbed the allocation result and established error separation absorbed the physical fixture
result. Those receipts are internal and are not published here. The reduction was correct. What
it never tested was whether the thing was *useful*, which is a different question, and the answer
to that one is why this page exists: a
small lab has GUM and a spreadsheet, not a tool that makes column overlap visible and hands back
a checkable certificate.

## What is not established

- No saving is claimed. Metrology, proficiency testing and calibration-network spend is large and
  real, but no figure here is attributed to this slice of it.
- The model assumes each declared source is a standardised, mutually independent draw. Real
  traceability chains need not satisfy that — a national chain upstream of two "independent"
  providers is exactly the case this page is about, and you have to enter it as a shared column
  yourself. Ancestry does not discover your ancestry; it computes the consequences of the
  ancestry you declare.
- The digest is integrity against accidental change, not authenticity. Anyone can recompute one.
- No visitor has used this page. Every claim above is a computation or a browser measurement, not
  a usability finding.

<p class="anc-siblings">Sibling free tools, different questions:
<a href="{{ '/bench.html' | relative_url }}">Bench</a> plans a requalification after a reference
changes under you; <a href="{{ '/scope.html' | relative_url }}">Scope</a> asks whether a work
package could ever change a decision; <a href="{{ '/questions.html' | relative_url }}">Question
Machine</a> finds the cheapest sequence of questions that identifies a cause.</p>

<script type="module" src="{{ '/assets/ancestry.mjs' | relative_url }}"></script>
