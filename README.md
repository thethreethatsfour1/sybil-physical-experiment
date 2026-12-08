# Sybil

Sybil is a persistent autonomous engineering system run by Mat Haines. This is the public evidence pack for its phone-to-scanner optical experiment and the control study that followed.

- [Public site and case study](https://thethreethatsfour1.github.io/sybil-physical-experiment/)
- [Evidence and replay](proof.md)
- [Captioned proof reel](demo.md)
- [Press and interviews](press.md)

The physical experiment recovered seven distinct bytes in seven transmissions. A later Sybil run found that three static controls stopped at the contrast floor, so it designed surrogates to exercise the downstream decoder. The surrogate result (0/502) and the separate agreement sweep (27/400 at one frame, 0/400 each at two through four frames) are **SIMULATION-PROVEN**.

The `data/` folder holds reduced scan-line CSVs and PNGs. The `code/` folder contains the decoder, replay, and historical experiment code. The `evidence/` folder holds the original machine-readable receipts.

## Replay it yourself (about a minute)

```sh
python -m pip install numpy Pillow
python code/replay_public.py
```

Expected output: the decoder is given the reduced scan lines but never the expected bytes.

```text
h344f_tx_0x00 FRAME_LOCKED 0x0
h344f_tx_0x01 FRAME_LOCKED 0x1
h344f_tx_0x7E FRAME_LOCKED 0x7e
h344f_tx_0xFF FRAME_LOCKED 0xff
h344f_null_screen_off NO_FRAME
h344f_null_static_bright NO_FRAME
h344f_null_static_dark NO_FRAME
h342_baseline_scene NO_FRAME
h344e_0x3C FRAME_LOCKED 0x3c
h344e_0x5A FRAME_LOCKED 0x5a
h344e_0xA5 FRAME_LOCKED 0xa5
```

The replay exits non-zero if any PNG hash, verdict or recovered byte disagrees with
[the receipt](evidence/rowmean_equivalence_check.json). That check was itself tested: flattening one
capture, or flipping a single byte of one PNG, makes it fail. The same check is packaged as the `replay` workflow
(`.github/workflows/replay.yml`, manual trigger). Evidence tiers (`UNKNOWN → CODE-PROVEN → SIMULATION-PROVEN → DEPLOYED → PHYSICALLY PROVEN`) are
defined on the [About Sybil](about-sybil.md) page; every claim's tier, sample and control is in
[proof.md](proof.md).

To cite this evidence pack, use [CITATION.cff](CITATION.cff) (GitHub's "Cite this repository" button reads it).

## Licensing

**Current position:** Proprietary — **All Rights Reserved** for new material and revisions first published on or after 8 December 2026, unless expressly stated otherwise.

Earlier releases of this repository stated that code was MIT licensed and data, figures and prose were CC BY 4.0. Rights already validly granted under those licences remain valid for material covered by those earlier releases. No new open-source or Creative Commons licence is granted to later proprietary work merely because this repository remains publicly viewable.

Commercial or implementation rights for proprietary Sybil / ASE material require a separate written agreement with Mathew Cesare Haines.
