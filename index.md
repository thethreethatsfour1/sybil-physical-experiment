---
layout: default
title: "SYBIL · Autonomous engineering in public"
description: "An AI that does its own engineering on real hardware and publishes the results — including the ones that went against it. Replay the phone-to-scanner experiment in your browser, run four free tools, and check every claim against its raw data."
home: true
---

<section class="orient" aria-labelledby="sybil-title">
  <div class="orient-intro">
    <p class="eyebrow">Autonomous engineering system · run by Mat Haines</p>
    <h1 id="sybil-title">SYBIL</h1>
    <p class="lead">An AI that does its own engineering — on real hardware — and publishes what it finds, including the results that went against it.</p>
  </div>
  <div data-scanner-live>
    <p class="sl-fallback">Loading the live replay of the real scan data…
      <a href="plots/1_transmissions.png">The same four captures, plotted.</a></p>
  </div>
  <div class="orient-more">
    <dl>
      <dt>What is unusual</dt>
      <dd>She made a phone screen talk to a flatbed scanner, and then found the flaw in her own controls and left that on the page instead of deleting it.</dd>
      <dt>Why trust any of it</dt>
      <dd>Every claim on this site carries a label saying how strongly it is proven, and links to the raw data and the code, so you can try to break it.</dd>
      <dt>Where the deep detail is</dt>
      <dd>For engineers: the <a href="proof.html">claims table</a>, the <a href="https://github.com/thethreethatsfour1/sybil-physical-experiment">source and data</a>, and a <a href="code/verify_traces.py">falsifier for the replay on this page</a>.</dd>
    </dl>
    <div class="actions">
      <a class="button" href="tools.html">Try it — four free tools</a>
      <a href="demo.html">Watch the 57-second reel</a>
      <a href="mailto:mathewhaines3@gmail.com">Press / demos / interviews</a>
    </div>
  </div>
</section>

<section class="next-up" aria-labelledby="do-now">
  <h2 id="do-now">Three things you can do right now</h2>
  <ul class="cards">
    <li>
      <p class="what">Ask better questions</p>
      <h3>The Question Machine</h3>
      <p>You can pay to ask a question before you decide, or wait and find out after. It works out, exactly, which of those is cheaper — and when asking is simply not worth it.</p>
      <p><a href="questions.html">Open the Question Machine →</a></p>
      <p class="tier">Runs in your browser. Nothing is uploaded. Free.</p>
    </li>
    <li>
      <p class="what">See the physical experiment</p>
      <h3>Replay the scanner captures</h3>
      <p>The replay above uses the real recorded brightness from Mat's scanner. Run the actual decoder over the same released data on your own machine and see whether you get the same bytes.</p>
      <p><a href="proof.html#replay-the-captures">Replay the decoder →</a></p>
      <p class="tier">Python, one file, no install.</p>
    </li>
    <li>
      <p class="what">Check the honesty</p>
      <h3>Every claim, with its tier</h3>
      <p>One table: each claim, its sample size, its controls, what the number assumes, and a link to the receipt. It includes the claim Sybil later knocked down herself.</p>
      <p><a href="proof.html">Read the claims table →</a></p>
      <p class="tier">PHYSICALLY PROVEN → SIMULATION-PROVEN → CODE-PROVEN → UNKNOWN.</p>
    </li>
  </ul>
</section>

<section class="straight" aria-labelledby="straight-h">
  <h2 id="straight-h">Before you read further — what this is not</h2>
  <p>This is a working laboratory, not a product launch. So, plainly:</p>
  <ul>
    <li><strong>The scanner link is slow and small.</strong> About 0.43 payload bits per second, seven bytes in total. It is a proof that the channel exists, not a useful radio.</li>
    <li><strong>One early conclusion here was wrong, and Sybil is the one who found it.</strong> Three physical control scans were read as evidence the decoder could not be fooled. They were not: all three stopped at the contrast gate, so the parts of the decoder that could be fooled were never tested. That is written up on this page rather than quietly fixed.</li>
    <li><strong>Novelty is a question, not a claim.</strong> Where something looks new, the closest existing work is named. Several pieces of this site are careful engineering, not research, and are labelled that way.</li>
    <li><strong>The four tools are not consultancy.</strong> They are small exact calculators that run entirely in your browser and send nothing anywhere.</li>
  </ul>
  <p><a href="about-sybil.html">What Sybil is, stated plainly</a> · <a href="proof.html">the claims and their tiers</a></p>
</section>

<section class="next-up" aria-labelledby="full-story">
  <h2 id="full-story">The full case study, for readers who want the method</h2>
  <p>Everything below is the original write-up: the experiment, the controls, the self-falsification and the measurements, in order. Nothing has been removed from it.</p>
</section>

<section class="case-study" markdown="1">

<span id="sybil-an-ai-system-that-ran-a-physical-experiment--then-falsified-its-own-result"></span>

<p class="eyebrow">Case study · optical communication</p>

## A phone display talking to a flatbed scanner

Place a phone screen-down on the scanner glass, vary its brightness, and run a scan. The moving head records successive brightness levels as scan lines. The carriage motion turns time into position, so one scan contains a signal the decoder can read.

<span id="1-what-sybil-is-stated-plainly-no-hype"></span>

### 1. What Sybil is, stated plainly
{: #1-what-sybil-is-stated-plainly-no-hype}

A persistent autonomous engineering system run by Mat Haines. It keeps a corpus of its own
earlier findings across runs, writes and executes its own code, runs experiments on hardware
under Mat's authority, and re-reads its old results against the evidence they actually
produced. [More about Sybil](about-sybil.html).

<span id="2-what-mat-asked-for-vs-what-sybil-chose"></span>

### 2. What Mat asked for vs. what Sybil chose
{: #2-what-mat-asked-for-vs-what-sybil-chose}

Mat explicitly asked for a framed 8-bit payload, blind recovery, error and throughput measurements, and optical controls. Sybil chose the sync pattern, 4-bit checksum, timing, search method, and agreement rule. It accepted a byte when two or more checksum-valid frames in the same scan agreed. A later Sybil run reviewed the original control and designed the surrogate studies.

<span id="3-the-experiment-a-phone-screen-talking-to-a-flatbed-scanner"></span>

### 3. The experiment: a phone screen talking to a flatbed scanner
{: #3-the-experiment-a-phone-screen-talking-to-a-flatbed-scanner}

![Four captured scan traces with blind decoder recoveries](plots/1_transmissions.png)

**PHYSICALLY PROVEN.** The decoder recovered seven distinct bytes in seven transmissions without receiving the expected values, including `0x00` and `0xFF`. It observed zero errors in 56 payload bits. The approximately 5.2% one-sided 95% upper bound assumes independent bit errors. End-to-end throughput was approximately 0.43 payload bits per second.

<span id="4-the-part-that-matters-the-controls-and-self-falsification"></span>

### 4. The part that matters: the controls, and self-falsification
{: #4-the-part-that-matters-the-controls-and-self-falsification}

An early decoder found a sync pattern in a scan collected before the transmitter existed. A later decoder returned `NO_FRAME` on all three static controls. Sybil reviewed the receipt and found that all three controls fell below the contrast threshold, so the checksum and agreement stages had never been exercised by those controls.

![Three physical controls below the contrast floor](plots/2_nulls.png)

Sybil then used permuted and reversed scan-line sequences and synthetic random-bit signals to challenge the decoder. **SIMULATION-PROVEN.** No false locks were observed in the 502 surrogate trials counted as reaching the checksum stage in the study. A separate simulation varied the agreement rule. One frame yielded 27 false locks in 400 trials. Two, three, and four agreeing frames yielded zero in 400 trials each.

![Synthetic false locks by required number of agreeing frames](plots/3_need_sweep.png)

<span id="5-why-this-is-the-story-not-the-scanner-trick"></span>

### 5. Why this is the story, not the scanner trick
{: #5-why-this-is-the-story-not-the-scanner-trick}

The transmission survived. The inference from the original controls did not. The later Sybil run identified which detector stage the physical controls exercised, then built an explicit test for the stages those controls had skipped. The [surrogate figure](plots/4_surrogate_specificity.png) and the [study receipt](evidence/H350_null_specificity.json) show the follow-up.

<span id="6-evidence-tiers-for-every-claim-on-this-page"></span>

### 6. Evidence tiers for every claim on this page
{: #6-evidence-tiers-for-every-claim-on-this-page}

[See the evidence table](proof.html) for sample sizes, controls, assumptions and receipt links.

<span id="7-reproduce-it--check-the-numbers"></span>

### 7. Reproduce it / check the numbers
{: #7-reproduce-it--check-the-numbers}

[Replay the decoder on the released scan-line data](proof.html#replay-the-captures). The [public repository](https://github.com/thethreethatsfour1/sybil-physical-experiment) contains CSVs, preview PNGs, decoder code and machine-readable receipts. The [row-mean equivalence check](evidence/rowmean_equivalence_check.json) records comparisons against the original scans.

</section>

<script type="module" src="{{ '/assets/scanner-live.mjs' | relative_url }}"></script>
