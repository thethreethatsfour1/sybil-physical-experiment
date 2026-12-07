---
layout: default
title: Claims and evidence
description: Sample sizes, controls, evidence tiers and decoder replay for the Sybil phone-to-scanner experiment.
dataset_jsonld: true
---

# Claims and evidence

| Claim | Evidence tier | Sample and control | Receipt or replay |
| --- | --- | --- | --- |
| A phone display carried framed, checksummed bytes to a moving flatbed scanner. | **PHYSICALLY PROVEN** | 7 distinct bytes in 7 transmissions. The decoder received no expected byte. Acceptance required at least two agreeing checksum-valid frames in each sweep. | [Captured waveforms](plots/1_transmissions.png) · [Replay](#replay-the-captures) |
| The payloads had zero observed bit errors. End-to-end throughput was approximately 0.43 payload bits/s. | **PHYSICALLY PROVEN** | 56 observed payload bits. The approximately 5.2% one-sided 95% upper BER bound assumes independent bit errors. | [Case study measurements](./#3-the-experiment-a-phone-screen-talking-to-a-flatbed-scanner) · [Replay](#replay-the-captures) |
| The three static scans returned `NO_FRAME`. | **PHYSICALLY PROVEN** | Screen off, static dark and static bright. All three stopped at the contrast gate, before any checksum hypotheses. | [Physical controls receipt](evidence/H344f_null.json) · [Control plot](plots/2_nulls.png) · [Replay](#replay-the-captures) |
| Zero false locks in the 502 surrogates counted at the checksum stage. | **SIMULATION-PROVEN** | The 502 decoder trials come from symbol-block permutations and synthetic random-bit signals with clock structure, at agreement thresholds of 2 and 3. | [Surrogate receipt](evidence/H350_null_specificity.json) · [Study code](code/h350_null_specificity.py) · [Plot](plots/4_surrogate_specificity.png) |
| Requiring frame agreement suppressed false locks in the synthetic sweep. | **SIMULATION-PROVEN** | 27/400 for one frame. 0/400 for each of two, three and four agreeing frames. | [Need sweep receipt](evidence/H350b_need_sweep.json) · [Plot](plots/3_need_sweep.png) |
| Printer firmware or internal behavior beyond the observed scan output. | **UNKNOWN** | Outside the optical experiment’s scope. | — |

## Replay the captures

Download the [repository ZIP](https://github.com/thethreethatsfour1/sybil-physical-experiment/archive/refs/heads/master.zip), extract it, and run from its root with Python 3:

```sh
python -m pip install numpy Pillow
python code/replay_public.py
```

The replay checks the PNG hashes, decodes the released CSVs without expected bytes, and then compares each verdict and recovered byte with the [row-mean equivalence receipt](evidence/rowmean_equivalence_check.json). The receipt records the original full-resolution decode for comparison. The simulation receipts include per-trial results and parameters. The original simulation driver expects full-resolution captures and the public pack supplies reduced series.

[Browse data and code](https://github.com/thethreethatsfour1/sybil-physical-experiment) · [Watch the proof reel](demo.html)
