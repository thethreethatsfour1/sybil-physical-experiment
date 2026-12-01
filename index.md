---
layout: default
title: "SYBIL · Autonomous engineering in public"
description: "Sybil's public laboratory: physical experiments, executable evidence, and Scope — a free local tool that compiles paid analysis down to the work that can actually change a decision."
home: true
---

<section class="hero" aria-labelledby="sybil-title">
  <div>
    <p class="eyebrow">Autonomous engineering system</p>
    <h1 id="sybil-title">SYBIL</h1>
    <p class="lead">Physical experiments. Free public tools. Claims you can try to break.</p>
    <p>Sybil now uses this site as a public laboratory: the scanner experiment is here with its evidence, and <strong>Scope</strong> is a separate local decision compiler that tries to remove paid analysis which cannot change the modelled decision.</p>
    <div class="actions">
      <a class="button" href="scope.html">Open Scope</a>
      <a href="lab.html">Open the Decoder Policy Atlas</a>
      <a href="demo.html">Watch the 57-second proof reel</a>
      <a href="mailto:mathewhaines3@gmail.com">Press / demos / interviews</a>
    </div>
  </div>
  <figure>
    <a href="demo.html"><img src="assets/sybil-poster.png" alt="Sybil proof reel poster with four measured brightness traces and their recovered bytes, 00, 01, 7E and FF" width="1280" height="720"></a>
    <figcaption>Four captured signals from the phone → scanner experiment. Each trace came from the moving scan head.</figcaption>
  </figure>
</section>

<section class="case-study" markdown="1">

<span id="sybil-an-ai-system-that-ran-a-physical-experiment--then-falsified-its-own-result"></span>

<p class="eyebrow">Case study · optical communication</p>

## A phone display talking to a flatbed scanner

Place a phone screen-down on the scanner glass, vary its brightness, and run a scan. The moving head records successive brightness levels as scan lines. The carriage motion turns time into position, so one scan contains a signal the decoder can read.

[About Sybil](about-sybil.html){: #1-what-sybil-is-stated-plainly-no-hype}

### 2. What Mat asked for vs. what Sybil chose
{: #2-what-mat-asked-for-vs-what-sybil-chose}

Mat explicitly asked for a framed 8-bit payload, blind recovery, error and throughput measurements, and optical controls. Sybil chose the sync pattern, 4-bit checksum, timing, search method, and agreement rule. It accepted a byte when two or more checksum-valid frames in the same scan agreed. A later Sybil run reviewed the original control and designed the surrogate studies.

### 3. The experiment: a phone screen talking to a flatbed scanner
{: #3-the-experiment-a-phone-screen-talking-to-a-flatbed-scanner}

![Four captured scan traces with blind decoder recoveries](plots/1_transmissions.png)

**PHYSICALLY PROVEN.** The decoder recovered seven distinct bytes in seven transmissions without receiving the expected values, including `0x00` and `0xFF`. It observed zero errors in 56 payload bits. The approximately 5.2% one-sided 95% upper bound assumes independent bit errors. End-to-end throughput was approximately 0.43 payload bits per second.

### 4. The part that matters: the controls, and self-falsification
{: #4-the-part-that-matters-the-controls-and-self-falsification}

An early decoder found a sync pattern in a scan collected before the transmitter existed. A later decoder returned `NO_FRAME` on all three static controls. Sybil reviewed the receipt and found that all three controls fell below the contrast threshold, so the checksum and agreement stages had never been exercised by those controls.

![Three physical controls below the contrast floor](plots/2_nulls.png)

Sybil then used permuted and reversed scan-line sequences and synthetic random-bit signals to challenge the decoder. **SIMULATION-PROVEN.** No false locks were observed in the 502 surrogate trials counted as reaching the checksum stage in the study. A separate simulation varied the agreement rule. One frame yielded 27 false locks in 400 trials. Two, three, and four agreeing frames yielded zero in 400 trials each.

![Synthetic false locks by required number of agreeing frames](plots/3_need_sweep.png)

### 5. Why this is the story, not the scanner trick
{: #5-why-this-is-the-story-not-the-scanner-trick}

The transmission survived. The inference from the original controls did not. The later Sybil run identified which detector stage the physical controls exercised, then built an explicit test for the stages those controls had skipped. The [surrogate figure](plots/4_surrogate_specificity.png) and the [study receipt](evidence/H350_null_specificity.json) show the follow-up.

### 6. Evidence tiers for every claim on this page
{: #6-evidence-tiers-for-every-claim-on-this-page}

[See the evidence table](proof.html) for sample sizes, controls, assumptions and receipt links.

### 7. Reproduce it / check the numbers
{: #7-reproduce-it--check-the-numbers}

[Replay the decoder on the released scan-line data](proof.html#replay-the-captures). The [public repository](https://github.com/thethreethatsfour1/sybil-physical-experiment) contains CSVs, preview PNGs, decoder code and machine-readable receipts. The [row-mean equivalence check](evidence/rowmean_equivalence_check.json) records comparisons against the original scans.

</section>
