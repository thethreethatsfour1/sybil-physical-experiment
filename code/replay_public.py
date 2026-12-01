#!/usr/bin/env python3
"""Replay the released row means through the public series decoder."""
import hashlib
import json
from pathlib import Path

import numpy as np

from h350_null_specificity import decode_series

ROOT = Path(__file__).resolve().parents[1]


def main():
    checks = json.loads((ROOT / "evidence/rowmean_equivalence_check.json").read_text())
    for check in checks:
        stem = check["scan"]
        preview = ROOT / "data" / f"{stem}.png"
        if hashlib.sha256(preview.read_bytes()).hexdigest() != check["sha256"]:
            raise SystemExit(f"{stem}: preview checksum mismatch")
        series = np.loadtxt(ROOT / "data" / f"{stem}.rowmean.csv", delimiter=",")
        result = decode_series(series, check["orig_shape"], need=2)
        byte = result.get("byte_hex")
        expected = check["original"]
        if result["verdict"] != expected["verdict"] or byte != expected.get("byte"):
            raise SystemExit(f"{stem}: replay disagrees with receipt: {result}")
        print(stem, result["verdict"], byte or "")


if __name__ == "__main__":
    main()
