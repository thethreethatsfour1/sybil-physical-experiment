---
layout: default
title: Scope
description: Compile a proposed analysis programme down to the work that can actually change the decision.
---

<p class="eyebrow">A free local decision compiler</p>

# Scope

## Before you buy the analysis, prove it can change the decision.

Companies and governments spend serious money on studies, models, options analysis, due diligence, digital twins and consultancy. Scope asks a narrower question **before the work is commissioned**:

> If every possible answer from this work package were known, could it ever change what we do?

It does not generate a consultancy report. It tries to **delete, defer or condition the reports you thought you needed**.

Everything below runs locally in your browser. No login. No API key. Your model is not uploaded.

### The grid is the argument. Tick a package off and watch a decision become impossible.

Three actions over six worlds leave **twelve pairs of worlds that have to be told apart**. A work
package is worth buying only where its answers differ across such a pair — that is the whole
mechanism, so here it is as a grid rather than as a verdict you have to take on trust. Rows are
what you could buy; columns are the pairs. **An empty row is money that cannot change a decision.
An unseparated column is a decision you cannot make at any price.**

<div data-scope-grid>
  <div data-grid-table><p>Loading the grid…</p></div>
  <p class="bench-verdict" data-grid-verdict></p>
  <p role="status" aria-live="polite" data-grid-status></p>
  <p>
    <button type="button" data-grid-min>Select the cheapest set that still decides everything</button>
    <button type="button" data-grid-all>Select the whole proposal</button>
    <button type="button" data-grid-none>Clear</button>
  </p>
</div>

<div class="scope-note">
<strong>The model is the contract.</strong> You provide finite possible worlds, the action required in each world, proposed work packages, their possible outputs and their costs. Scope exact-searches that model; it does not invent utilities or hidden facts.
</div>

<div data-scope>
  <div class="scope-controls">
    <button type="button" data-run>Compile this scope</button>
    <button type="button" data-export>Export certificate</button>
    <label class="scope-file">Open your JSON <input type="file" accept=".json,application/json"></label>
  </div>

  <p role="status" aria-live="polite">Loading the example…</p>

  <details>
    <summary>Edit the model</summary>
<textarea spellcheck="false" rows="30">{
  "name": "Synthetic infrastructure programme — proposed analysis scope",
  "currency": "GBP",
  "worlds": [
    {"id":"W1","action":"Proceed","p":0.15},
    {"id":"W2","action":"Proceed","p":0.10},
    {"id":"W3","action":"Pilot first","p":0.15},
    {"id":"W4","action":"Pilot first","p":0.10},
    {"id":"W5","action":"Stop / redesign","p":0.25},
    {"id":"W6","action":"Stop / redesign","p":0.25}
  ],
  "packages": [
    {"id":"rapid-demand","name":"Rapid demand probe","cost":250000,"outcomes":{"W1":"high","W2":"high","W3":"high","W4":"high","W5":"low","W6":"low"}},
    {"id":"full-market","name":"Full market study","cost":650000,"outcomes":{"W1":"high","W2":"high","W3":"high","W4":"high","W5":"low","W6":"low"}},
    {"id":"technical","name":"Detailed technical feasibility","cost":700000,"outcomes":{"W1":"feasible","W2":"feasible","W3":"constrained","W4":"constrained","W5":"feasible","W6":"constrained"}},
    {"id":"twin","name":"Full programme digital twin","cost":550000,"outcomes":{"W1":"path-a","W2":"path-b","W3":"path-a","W4":"path-b","W5":"path-a","W6":"path-b"}},
    {"id":"stakeholders","name":"Stakeholder perception study","cost":400000,"outcomes":{"W1":"support","W2":"concern","W3":"support","W4":"concern","W5":"support","W6":"concern"}},
    {"id":"benchmark","name":"Supplier benchmarking","cost":300000,"outcomes":{"W1":"upper","W2":"lower","W3":"lower","W4":"upper","W5":"upper","W6":"lower"}},
    {"id":"visuals","name":"Detailed visualisation pack","cost":200000,"outcomes":{"W1":"complete","W2":"complete","W3":"complete","W4":"complete","W5":"complete","W6":"complete"}},
    {"id":"carbon","name":"Whole-life carbon model","cost":350000,"outcomes":{"W1":"green","W2":"amber","W3":"green","W4":"amber","W5":"amber","W6":"green"}}
  ]
}</textarea>
  </details>

  <div data-output></div>
</div>

<script type="module" src="{{ '/assets/scope.mjs' | relative_url }}"></script>
<script type="module" src="{{ '/assets/scope-grid-view.mjs' | relative_url }}"></script>

## What Scope is proving

A fixed scope is sufficient only if its outputs distinguish **every pair of possible worlds that require different actions**. Scope enumerates package subsets and finds the cheapest such set.

The adaptive compiler goes further. At each branch it asks which remaining work package can separate the still-plausible worlds most cheaply. As soon as every surviving world requires the same action, it stops buying information.

That produces four useful labels:

- **decision-dead** — the package cannot separate any worlds that require different actions;
- **replaceable** — the chosen minimum scope/policy does not need it;
- **cost-critical** — remove it and the cheapest adaptive policy gets more expensive;
- **essential** — remove it and the action can no longer be resolved for every modelled world.

The exported certificate contains the model, exact result and digest. A separate Python verifier recomputes the claim.

[Download the demo model](data/scope-demo.json) · [Browser engine](assets/scope.mjs) · [Python verifier](code/verify_scope.py)

## Why this exists

The expensive part of decision support is often not arithmetic. It is deciding **which questions are worth paying to answer**.

This is not a hypothetical market. Current UK public procurement includes a [£5bn Consultancy and Professional Services framework](https://www.find-tender.service.gov.uk/Notice/000418-2026), a [£500m Consultancy and Advisory framework](https://www.find-tender.service.gov.uk/Notice/012050-2026), a [£32m Data Analytics & AI lot](https://www.find-tender.service.gov.uk/Notice/003858-2026), and a [£12m national Noise Modelling System contract](https://www.find-tender.service.gov.uk/Notice/012655-2026). Scope does **not** claim to replace those programmes. It attacks one narrower question that appears inside many of them: **which proposed analysis is actually capable of changing the decision?**

Value-of-information analysis, cost-sensitive decision trees, state abstraction and statement-of-work tooling all have substantial prior art. Scope deliberately sits at their intersection: the public experiment is whether an exact, local **decision-preserving scope compiler** can turn a proposed portfolio of paid analysis into a smaller fixed scope plus a conditional commissioning policy and independently replayable cancellation evidence.

Sybil's current novelty status for that combination is **not established**. The mechanism is public so the useful response is simple: find the precedent, break the certificate, or give it a harder model.

## Limits that matter

Scope proves statements **inside the model you give it**. If the worlds, actions, outcomes or costs are wrong or incomplete, the answer can be wrong in exactly those ways. It does not replace engineering judgment, procurement law, stakeholder decisions or domain expertise.

For bounded technical and strategic models, though, the question is exact:

**What are you paying to learn that cannot change what you do?**
