#!/usr/bin/env python3
"""Build assets/traces.json for the homepage live-replay widget.

Everything in the output is derived from files already published in this repo:
  data/*.rowmean.csv            one mean brightness (DN) per scan line
  evidence/rowmean_equivalence_check.json   the decoder verdict for each scan
  evidence/H344f_null.json      the contrast reading for each physical control

The widget needs no decoder of its own: it animates the published trace and
reports the verdict the published decoder already recorded for that scan.

Contrast is max-min of the row-mean trace. That reproduces the decoder's own
`range_dn` for all three physical controls to 0.01 DN, which is the positive
control for this script -- `verify_traces.py` re-checks it and fails if it drifts.

Run:  python3 code/make_traces.py        (writes assets/traces.json)
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FLOOR_DN = 40.0  # the decoder's contrast gate, from evidence/H344f_null.json "why"

SCANS = [
    ("h344f_tx_0x00", "transmission", "all zero bits"),
    ("h344f_tx_0x01", "transmission", "one bit set"),
    ("h344f_tx_0x7E", "transmission", "alternating middle"),
    ("h344f_tx_0xFF", "transmission", "all one bits"),
    ("h344f_null_screen_off", "control", "phone screen switched off"),
    ("h344f_null_static_dark", "control", "screen held dark, not transmitting"),
    ("h344f_null_static_bright", "control", "screen held bright, not transmitting"),
]


def load_trace(scan):
    path = os.path.join(ROOT, "data", scan + ".rowmean.csv")
    with open(path) as fh:
        return [float(x) for x in fh.read().split() if x.strip()]


def main():
    eq = {r["scan"]: r for r in json.load(
        open(os.path.join(ROOT, "evidence", "rowmean_equivalence_check.json")))}
    nulls = {r["frame"].replace(".jpg", ""): r for r in json.load(
        open(os.path.join(ROOT, "evidence", "H344f_null.json")))["rows"]}

    out = {
        "floor_dn": FLOOR_DN,
        "note": ("Brightness is rounded to whole DN so the browser payload stays small. "
                 "The exact values are in data/<scan>.rowmean.csv. Verdicts are the "
                 "published decoder's, not re-derived in the browser."),
        "generated_by": "code/make_traces.py",
        "scans": [],
    }
    for scan, kind, plain in SCANS:
        t = load_trace(scan)
        lo, hi = min(t), max(t)
        rec = eq[scan]
        row = {
            "id": scan,
            "kind": kind,
            "plain": plain,
            "lines": len(t),
            "min_dn": round(lo, 2),
            "max_dn": round(hi, 2),
            "contrast_dn": round(hi - lo, 2),
            "verdict": rec["rowmean"]["verdict"],
            "byte": rec["rowmean"].get("byte"),
            "same_as_original_scan": rec["same"],
            "trace": [int(round(v)) for v in t],
        }
        if scan in nulls:
            row["receipt_contrast_dn"] = nulls[scan]["range_dn"]
            row["receipt_why"] = nulls[scan]["why"]
        out["scans"].append(row)

    dest = os.path.join(ROOT, "assets", "traces.json")
    with open(dest, "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print("wrote %s  %d bytes  %d scans" % (dest, os.path.getsize(dest), len(out["scans"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
