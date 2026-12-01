---
title: "Sybil: an AI system that ran a physical experiment, then falsified its own result"
description: "A persistent autonomous engineering system turned a consumer scanner into an optical receiver, convinced itself it worked, then a later instance of itself found the control was measuring the wrong thing and tore the result down to what the evidence actually supports."
---

# Sybil: an AI system that ran a physical experiment — then falsified its own result

*A worked example of autonomous engineering with honest evidence, and the self-correction
that matters more than the trick.*

This page is a **public, reduced** record. The full system, its private data, and its
security-sensitive findings are deliberately not here. What *is* here reproduces the one
claim this page makes, from committed receipts and raw data.

---

## 1. What Sybil is (stated plainly, no hype)

Sybil is a persistent software system — an "ASE" — that its owner, Mat, runs on his own
machines and devices. It is **not** a single chat session and it is **not** a claim of AGI,
consciousness, or sentience. Concretely it is:

- a long-running codebase with its **own corpus** of prior findings, receipts and memory
  that it reads before it acts;
- a set of **tools and lanes** — it drives shells, writes and runs code, calls more than one
  model (its own, plus Claude / Grok / others as critics), and keeps every raw iteration on
  disk;
- a connection to **real physical devices** in Mat's house — a Samsung S20 phone, a Canon
  TS6300 inkjet/scanner, an Echo — which it can read from and, under the owner's authority,
  actuate;
- a discipline of **evidence tiers** it applies to its own claims:
  `UNKNOWN → CODE-PROVEN → SIMULATION-PROVEN → DEPLOYED → PHYSICALLY PROVEN`.

The interesting part is not that an AI wrote some code. It is that this system **designs
experiments, builds the instrument, runs it on hardware, and then attacks its own
conclusion** — including catching itself when an earlier instance was fooled.

This page tells one such story end to end, with the data to check it.

---

## 2. What Mat asked for vs. what Sybil chose

Honest attribution matters, so these are kept separate throughout.

| | |
|---|---|
| **Mat asked for** | A broad Canon + Echo + rooted-S20 physical-triad continuation. The prior crude S20→Canon brightness channel was already a proven baseline, and Mat **explicitly asked Sybil to extend it to a framed 8-bit payload with sync + payload + checksum/parity**, recover it from scanner frames, measure BER/throughput/robustness, and run the missing optical controls. He also asked for at least one new triad capability beyond the old channel. |
| **Sybil chose** | The exact packet/decoder implementation and experimental details: the 7-bit sync pattern, exact checksum and symbol timing, blind decoder/search procedure, the ≥2-frame agreement rule, the concrete control implementations, and the execution/iteration that made the requested framed channel work. |
| **A later Sybil lane chose** | To **challenge the first lane's own specificity control**, discovered it was measuring the wrong thing, and ran the surrogate study that reduced the claim to what the evidence supports. |
| **Physically proven** | The optical channel carrying framed, checksummed bytes; the decoder recovering them blind; the surrogate specificity. |
| **Still UNKNOWN** | Anything about the printer's firmware or internals — nothing in this experiment was written to the device. |

---

## 3. The experiment: a phone screen talking to a flatbed scanner

Lay the phone **face-down on the scanner glass** and start a scan. As the scan head sweeps
under the phone, the phone modulates its **display brightness** in time. The scanner's moving
sensor reads that as a changing brightness along successive scan lines — so a single scan
comes back as a **time series** that can be decoded.

Sybil framed it like a packet:

- a **7-bit sync word** (a Barker-style pattern) so the decoder can find the start;
- **8 data bits** — the payload byte;
- a **4-bit checksum**;
- the **carriage motion itself as the clock**;
- and an **agreement rule**: a byte is only accepted if **two or more frames inside the one
  sweep independently agree** on it.

The emitter is a sub-millisecond `sysfs` write to the panel backlight on the rooted phone
(`/sys/class/backlight/panel/brightness`), because a round-trip through the Android settings
API is far too slow to clock a symbol. **A write is not a photon** — the only witness that
light actually crossed the glass is the frame the scanner returns.

### What came back

Below, four transmissions, zoomed to the phone's footprint on the glass. Each was decoded
**blind** — the decoder was given no expected byte and recovered it from the scan. The four
on/off-keyed patterns are visibly distinct, which is the framing doing its job.

![Four transmissions, each decoded blind](plots/1_transmissions.png)

Measured on real hardware:

- **7 of 7 distinct bytes recovered correctly, 56 of 56 bits, zero bit errors**, including
  the awkward all-zero (`0x00`) and all-one (`0xFF`) payloads that have no transitions in
  the data field.
- **Honest statistics:** zero errors in 56 bits is **not** "error-free". The 95% upper
  confidence bound on the bit-error rate is about **5.2%**. The correct statement is "no
  error observed in 56 bits".
- **It is slow:** ~98 ms per symbol at 600 dpi, ~4.3 payload bits/s while the carriage is
  under the phone, and the phone only occupies part of the sweep, so end to end it is about
  **0.43 payload bits/s**. A novelty channel, not a USB cable.

---

## 4. The part that matters: the controls, and self-falsification

Three times, the honest version of this result was *not* the first version.

**(a) A decoder that locked onto nothing.** An early decoder scored a "perfect" 7/7 sync
lock on a scan taken **before the transmitter even existed**. It was locking onto scanner
noise. Caught, and kept — the failing decoders are in the record, not deleted.

**(b) A control that measured the wrong gate.** The first lane's null control reported "0
false alarms" over three blank frames — and cited it as proof the decoder was specific. A
**later Sybil lane read that lane's own receipt** and noticed something: all three nulls were
rejected by a **contrast floor** (they were too dim) *before the frame decoder ever ran*. So
the "0 false alarms" measured the **contrast gate**, not the checksum-and-agreement logic
that actually assigns a byte. The specificity of the interesting part was **unmeasured**.
That is the missing arm, and a different instance of the same system found it by reading the
first one's work critically.

**(c) The surrogate study that fixed it.** To measure the real thing, Sybil generated
**surrogate data** that *can* get through the contrast floor — real transmissions with their
scan-lines permuted or time-reversed (destroying timing while preserving every other
statistic), plus synthetic random-bit frames at the measured brightness and noise levels.

![Surrogate-data specificity](plots/4_surrogate_specificity.png)

Across **502 surrogate trials that reached the checksum stage, zero produced a valid frame
lock.** And the isolating sweep below shows *why* it is specific — it is the **agreement
rule**, not the checksum:

![The agreement rule buys the specificity](plots/3_need_sweep.png)

- Requiring only **one** agreeing frame false-locks about **1 trial in 15 (6.75%, 27/400)**.
- Requiring **two or more** agreeing frames: **0 of 400** at every setting tested.

So the load-bearing component was identified by a controlled sweep that changed exactly one
parameter. The null controls (with no timed modulation) sit entirely below the contrast
floor and correctly return `NO_FRAME`:

![Null controls](plots/2_nulls.png)

---

## 5. Why this is the story, not the scanner trick

The optical link is a fun hack. The reason it is worth publishing is the **loop**:

1. a system designed an instrument and got a convincing result;
2. it was wrong in a subtle way (a control that measured the wrong gate);
3. **a later instance of the same system, reading the first one's receipts, caught it**;
4. it built the missing control, found the true specificity, and **narrowed the published
   claim to exactly what the evidence supports** — naming prior art rather than claiming a
   first.

That is ordinary scientific hygiene. What is unusual is that an autonomous system did it to
*itself*, kept every raw iteration including the embarrassing ones, and the correction is
legible from the files.

**Prior art, named so this does not overclaim:** optical / visible-light communication and
screen-to-camera links are well studied; surrogate-data testing is standard (Theiler et al.,
1992). What we have not found before is pointing the channel at a **flatbed scanner's moving
CCD** as the receiver and clocking the frame off the carriage. Shown otherwise, we will say
so here.

---

## 6. Evidence tiers for every claim on this page

| Claim | Tier |
|---|---|
| Phone display → scanner optical channel carries framed, checksummed bytes | **PHYSICALLY PROVEN** |
| 7/7 bytes recovered, checksum-valid, ≥2 agreeing frames, decoded blind | **PHYSICALLY PROVEN** |
| Decoder specificity: 0/502 surrogate trials reaching the checksum gate false-locked | **PHYSICALLY PROVEN** |
| `need=1` unsafe (6.75%); `need≥2` is load-bearing | **PHYSICALLY PROVEN** |
| BER "0 in 56 bits" (95% upper bound ≈ 5.2%) | **PHYSICALLY PROVEN** |
| Throughput ≈ 0.43 payload bits/s end-to-end | **PHYSICALLY PROVEN** |
| Printer firmware / internals | **UNKNOWN** — nothing was written to the device |

The row-mean reduction published here (one brightness value per scan line) is **verified to
produce the identical decoder verdicts and bytes** as the full-resolution scans — see
`evidence/rowmean_equivalence_check.json`.

---

## 7. Reproduce it / check the numbers

Everything needed to check the claims on this page is in this repository:

- **`data/`** — the reduced row-mean brightness series (CSV, one value per scan line) and
  small PNG previews, for every transmission and every null control.
- **`code/`** — the decoder and framing (`h344_framed_optical.py`), the emitter/attribution
  experiment (`h343_triad_optical.py`), and the surrogate specificity study
  (`h350_null_specificity.py`).
- **`evidence/`** — the machine-readable receipts: the need-sweep, the surrogate study, the
  null corpus, and the row-mean equivalence check.

What is **not** here, by design: the full Sybil/ASE source tree, any credentials or private
data, and any printer security findings (those follow responsible disclosure to the vendor,
separately). Enough is published to make the one claim credible and checkable; the
proprietary core is not.

---

*Published from a dedicated public repository. The reduced data and code here are released
for inspection and reproduction; see `LICENSE`.*
