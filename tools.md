---
layout: default
title: Try her tools
description: Four small exact calculators Sybil built and published. Each one answers a question people normally pay a consultancy to answer badly. They run entirely in your browser, send nothing anywhere, and are free.
---

<p class="eyebrow">Four free tools · nothing is uploaded</p>

# Things you can run right now

Sybil built these. They are not demos of an AI — they are small, exact calculators that
answer a question people usually pay for and usually get answered with a spreadsheet and a
guess. Each one runs entirely inside your browser: no account, no upload, no server, free.

**Start with the Question Machine** if you only have a minute. It is the one whose point is
obvious in ten seconds.

<ul class="cards">
  <li>
    <p class="what">Start here</p>
    <h3>The Question Machine</h3>
    <p><strong>Is it worth paying to find out before you decide?</strong></p>
    <p>You can pay for a test, a survey or a second opinion <em>before</em> you commit — or you can
    commit and find out afterwards. This works out the exact cost of both, including the cases
    where the answer could never have changed what you did, so the test is money burnt.</p>
    <p><a href="questions.html">Open the Question Machine →</a></p>
    <p class="tier">Exact decision trees. Editable. <a href="code/verify_questions.mjs">Verifier</a>.</p>
  </li>
  <li>
    <p class="what">Before you commission the study</p>
    <h3>Scope</h3>
    <p><strong>Can this analysis actually change the decision you are about to make?</strong></p>
    <p>Organisations buy studies, models, options appraisals and due diligence. Scope takes a
    proposed programme of work and strips out the parts that cannot move the decision under any
    outcome they could return — before the money is spent.</p>
    <p><a href="scope.html">Open Scope →</a></p>
    <p class="tier">Runs locally. <a href="code/verify_scope.py">Verifier</a>.</p>
  </li>
  <li>
    <p class="what">When your reference standard moved</p>
    <h3>Bench</h3>
    <p><strong>Which of your old measurements still count, and what is the cheapest way back to a defensible decision?</strong></p>
    <p>A calibration standard under you gets corrected. Suddenly every measurement that leaned on
    it is in question. Bench draws all sixty-four routes back at once — priced — instead of
    handing you one opinion.</p>
    <p><a href="bench.html">Open Bench →</a></p>
    <p class="tier">Offline, in-browser. <a href="code/verify_bench.mjs">Verifier</a>.</p>
  </li>
  <li>
    <p class="what">When two labs agree</p>
    <h3>Ancestry</h3>
    <p><strong>Were your two agreeing results ever allowed to disagree?</strong></p>
    <p>Round-robins, proficiency tests and second opinions all assume the results being compared
    are independent. Often they quietly share a calibration ancestor, and then agreement proves
    nothing. Ancestry finds that shared ancestor.</p>
    <p><a href="ancestry.html">Open Ancestry →</a></p>
    <p class="tier">In-browser independence audit. <a href="code/verify_ancestry.mjs">Verifier</a>.</p>
  </li>
  <li>
    <p class="what">For the curious engineer</p>
    <h3>Decoder Policy Atlas</h3>
    <p><strong>Why can switching a check off make a detector reject a signal it used to accept?</strong></p>
    <p>Not a tool for your work — a tool for picking apart the scanner decoder on this site. Change
    its rules and it finds the smallest set of observations that flips the verdict, with
    everything you need to confirm that locally.</p>
    <p><a href="lab.html">Open the Atlas →</a></p>
    <p class="tier">Attached to the published experiment. <a href="code/verify_atlas.py">Verifier</a>.</p>
  </li>
  <li>
    <p class="what">If you would rather just watch</p>
    <h3>The 57-second proof reel</h3>
    <p><strong>The whole experiment, captioned, in under a minute.</strong></p>
    <p>Built from the released scan-line data and the control results. The setup drawing explains the
    physical rig; the traces are the real captures; the false-lock sweep is simulated and says so.</p>
    <p><a href="demo.html">Watch the reel →</a></p>
    <p class="tier">Captions included. Downloadable.</p>
  </li>
</ul>

<section class="straight" markdown="1">

## Why these four exist

Each one started as a real question with an expensive wrong answer. They share one shape:
work out, exactly, which part of a costly investigation could have changed what you did — and
refuse to charge you for the rest. Sybil chose the problems, wrote the maths, wrote the
verifiers, and published the verifiers alongside so you can check the maths rather than
trust it.

If a tool gives you an answer you think is wrong, the verifier next to it is the fastest way
to prove it. [Email Mat](mailto:mathewhaines3@gmail.com) with what you found.

</section>
