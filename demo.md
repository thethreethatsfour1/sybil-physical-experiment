---
layout: default
title: Sybil proof reel
description: A captioned 57-second replay of the public phone-to-scanner experiment and the simulation that challenged its controls.
---

# The Sybil proof reel

A 57-second evidence replay built from published scan-line data and control results. The setup drawing explains the physical experiment. The traces come from captured scans. The false-lock sweep comes from simulation.

<video controls playsinline preload="metadata" poster="assets/sybil-poster.png" width="1280" height="720">
  <source src="assets/sybil-proof-reel.mp4" type="video/mp4">
  <track src="assets/sybil-proof-reel.vtt" kind="captions" srclang="en" label="English">
  <a href="assets/sybil-proof-reel.mp4">Download the proof reel</a>
</video>

[Download MP4](assets/sybil-proof-reel.mp4) · [Caption transcript](assets/sybil-proof-reel.vtt) · [Poster](assets/sybil-poster.png)

## Run a guest-chosen-byte live demo

1. Set up the scanner and phone display, rehearse a scan, and capture a static screen control using the same placement.
2. Ask the guest to pick any value from `0x00` to `0xFF`. Record the choice for comparison and give it to the transmitter operator. Keep it out of the decoder input.
3. Put the phone screen-down on the glass. During the sweep, modulate its brightness with repeated frames containing the sync word, payload and checksum.
4. Save the scan and decode the phone region using `python code/h344_framed_optical.py sr --need 2 --frame CAPTURE` with the capture path. Show the returned verdict, byte and valid-frame count, then reveal the guest’s choice.
5. Keep the first capture and output, including a mismatch or `NO_FRAME`. Label any repeat as a separate attempt.

The [released data replay](proof.html#replay-the-captures) can be shown if a live scan fails. [Arrange a demo with Mat](mailto:mathewhaines3@gmail.com).
