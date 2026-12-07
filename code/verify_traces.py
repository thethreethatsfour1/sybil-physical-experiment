#!/usr/bin/env python3
"""Falsifier for assets/traces.json, the data behind the homepage replay widget.

Four independent checks, each one able to fail:

  1. REBUILD      re-derive the file from the published CSVs and receipts and
                  compare byte-for-byte with what is served.
  2. CONTROL      max-min of each published row-mean trace must reproduce the
                  decoder's own `range_dn` in evidence/H344f_null.json to
                  <= 0.01 DN. If this drifts, the contrast meter on the
                  homepage is measuring something other than the decoder's gate.
  3. GATE         every control must sit below the 40 DN floor and every
                  transmission above it; and every number the file DECLARES
                  (verdict, byte, contrast, min, max, line count) is re-derived
                  from the CSVs and receipts, not from the generator -- so an
                  edit to make_traces.py cannot certify itself.
  4. ROUNDING     the whole-DN trace shipped to the browser must not change any
                  scan's side of the floor, and must stay within 0.5 DN of the
                  exact CSV at every scan line.

Run:  python3 code/verify_traces.py        exit 0 = all four pass
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "code"))
FAIL = []


def check(name, ok, detail):
    print(("PASS " if ok else "FAIL ") + name + " :: " + detail)
    if not ok:
        FAIL.append(name)


def main():
    served_path = os.path.join(ROOT, "assets", "traces.json")
    served_bytes = open(served_path, "rb").read()
    served = json.loads(served_bytes)

    # 1. REBUILD
    tmp = served_path + ".verify"
    os.rename(served_path, tmp)
    try:
        subprocess.run([sys.executable, os.path.join(ROOT, "code", "make_traces.py")],
                       check=True, stdout=subprocess.DEVNULL)
        rebuilt = open(served_path, "rb").read()
    finally:
        os.replace(tmp, served_path)
    check("1 REBUILD", rebuilt == served_bytes,
          "%d served bytes vs %d rebuilt" % (len(served_bytes), len(rebuilt)))

    nulls = {r["frame"].replace(".jpg", ""): r for r in json.load(
        open(os.path.join(ROOT, "evidence", "H344f_null.json")))["rows"]}
    eq = {r["scan"]: r for r in json.load(
        open(os.path.join(ROOT, "evidence", "rowmean_equivalence_check.json")))}

    # 2. CONTROL  3. GATE  4. ROUNDING
    worst_control, gate_bad, worst_round, flipped = 0.0, [], 0.0, []
    for s in served["scans"]:
        exact = [float(x) for x in open(
            os.path.join(ROOT, "data", s["id"] + ".rowmean.csv")).read().split()]
        contrast = max(exact) - min(exact)
        if s["id"] in nulls:
            d = abs(contrast - nulls[s["id"]]["range_dn"])
            worst_control = max(worst_control, d)
        below = contrast < served["floor_dn"]
        if (s["kind"] == "control") != below:
            gate_bad.append(s["id"])
        if s["verdict"] != eq[s["id"]]["rowmean"]["verdict"]:
            gate_bad.append(s["id"] + ":verdict")
        if s["byte"] != eq[s["id"]]["rowmean"].get("byte"):
            gate_bad.append(s["id"] + ":byte")
        # the file's own declared numbers, checked against the CSV rather than
        # against the generator -- so editing make_traces.py AND the data still fails
        for field, want in (("contrast_dn", contrast), ("min_dn", min(exact)), ("max_dn", max(exact))):
            if abs(s[field] - round(want, 2)) > 0.011:
                gate_bad.append("%s:%s" % (s["id"], field))
        if s["lines"] != len(exact):
            gate_bad.append(s["id"] + ":lines")
        worst_round = max(worst_round, max(abs(a - b) for a, b in zip(exact, s["trace"])))
        shipped_contrast = max(s["trace"]) - min(s["trace"])
        if (shipped_contrast < served["floor_dn"]) != below:
            flipped.append(s["id"])

    check("2 CONTROL", worst_control <= 0.01,
          "worst |computed contrast - receipt range_dn| = %.4f DN over %d physical controls"
          % (worst_control, len(nulls)))
    check("3 GATE", not gate_bad,
          "7 scans: controls below %.0f DN, transmissions above; verdicts, bytes and declared contrast/min/max/lines all re-derived from the CSVs and receipts%s"
          % (served["floor_dn"], "" if not gate_bad else " -- offenders " + ",".join(gate_bad)))
    check("4 ROUNDING", worst_round <= 0.5 and not flipped,
          "worst rounding error %.4f DN, scans whose floor side moved: %d"
          % (worst_round, len(flipped)))

    print("\n%d/4 checks passed" % (4 - len(FAIL)))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
