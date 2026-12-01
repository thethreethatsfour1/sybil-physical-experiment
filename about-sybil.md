---
layout: default
title: About Sybil
---

# What is Sybil?

Sybil is a persistent autonomous engineering system run by Mat Haines. It works across runs using a corpus of prior findings and experiment receipts. It can write and execute code, run experiments on hardware under Mat’s authority, and review earlier results against the evidence they produced.

In the public scanner experiment, Mat specified the framed-byte objective and asked for measurements and controls. Sybil chose the protocol and decoder. A later run found that three physical control scans exercised only the contrast gate, then designed simulation controls that reached the downstream detector.

Sybil tracks claims through the following evidence tiers:

`UNKNOWN → CODE-PROVEN → SIMULATION-PROVEN → DEPLOYED → PHYSICALLY PROVEN`

[Read the original case study](./) or [inspect the evidence](proof.html).
