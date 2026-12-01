#!/usr/bin/env python3
"""Regenerate the bounded, single-hypothesis examples from published scan-line data."""
import hashlib
import json
from pathlib import Path

import numpy as np
from h350_null_specificity import H, decode_series

ROOT = Path(__file__).resolve().parents[1]


def observations(runs, unit):
    lengths = [max(1, round(n / unit)) for _, n in runs]
    symbols = [int(bit) for (bit, _), n in zip(runs, lengths) for _ in range(n)]
    core = symbols[lengths[0]:len(symbols) - lengths[-1]]
    for at in range(len(core) - H.FRAME_LEN + 1):
        window = core[at:at + H.FRAME_LEN]
        if window[:len(H.SYNC)] == H.SYNC:
            bits = "".join(map(str, window[len(H.SYNC):]))
            yield dict(clock=0, at=at, byte=int(bits[:H.NDATA], 2), check=int(bits[H.NDATA:], 2))


def examples():
    for match in json.loads((ROOT / "evidence/rowmean_equivalence_check.json").read_text()):
        path = ROOT / "data" / (match["scan"] + ".rowmean.csv")
        series = np.loadtxt(path, delimiter=",")
        result = decode_series(series, match["orig_shape"], need=2)
        if result["verdict"] != "FRAME_LOCKED":
            continue
        midpoint = series.min() + (series.max() - series.min()) / 2
        runs = H._runs(series > midpoint)
        frames = list(observations(runs, result["unit_lines"]))
        if len(frames) > 12:
            continue
        valid = [frame["byte"] for frame in frames if frame["check"] == H.cksum(frame["byte"])]
        assert len(valid) == result["valid_frames"] and set(valid) == {int(result["byte_hex"], 16)}
        yield dict(name=f"Capture · 0x{int(result['byte_hex'], 16):02X}",
                   frames=frames, source=str(path.relative_to(ROOT)),
                   sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                   hypothesis=result["hypotheses_tried"], unitLines=result["unit_lines"])


if __name__ == "__main__":
    print(json.dumps(list(examples()), indent=2))
