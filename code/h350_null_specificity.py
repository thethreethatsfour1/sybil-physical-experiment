#!/usr/bin/env python3
"""H350 -- WHAT DOES H344's ZERO FALSE-ALARM RATE ACTUALLY MEASURE?

THE OBSERVATION THAT STARTED THIS (side3 lane, 2026-11-29T20:3xZ)
-----------------------------------------------------------------
side1's `H344f_null.json` reports `false_alarms: 0` over 3 null frames and is cited as the
specificity control for four byte recoveries (0x00, 0x01, 0x7E, 0xFF, all FRAME_LOCKED with
checksum-valid agreeing frames). But the same file reports, in the author's own field,
`hypotheses_total: 0`, and every row's `why` is "contrast N DN below the 40.0 DN floor"
(3.10, 17.18, 22.37 DN against a 40 DN floor).

**Those three nulls never reached the frame decoder.** `decode_searched` returns NO_FRAME on
the contrast test before `clock_hypotheses` is ever called. So the measured 0/3 is a fact
about the CONTRAST GATE, and the specificity of the clock search + 4-bit checksum + 2-frame
agreement -- the part that actually assigns a byte -- is UNMEASURED. The decoder's own
docstring says a detector that has never been aimed at nothing has not been measured; this
one has been aimed at nothing that could get through the door.

This is not a criticism of the positive result. It is the missing arm.

THREE NULLS THAT CAN GET THROUGH THE DOOR
-----------------------------------------
A28  FLOOR OFF. The same three static frames, `min_range=0`. Isolates the gate: if the
     decoder false-locks here, the 0/3 was entirely the floor.
A29  LINE-PERMUTED REAL TRANSMISSION. Take a frame that genuinely FRAME_LOCKED, randomly
     permute its scan lines, and decode. Contrast, histogram, ROI, line count and run
     statistics are all preserved almost exactly; only the TEMPORAL ORDER is destroyed. A
     lock here means the verdict is not about timing at all. This is the high-contrast null
     the corpus does not have, and the only one of the three that is a fair fight.
A30  TIME-REVERSED REAL TRANSMISSION. SYNC is asymmetric, so a reversal should NOT decode
     to the transmitted byte. If it decodes to ANY byte with a valid checksum, the checksum
     is not constraining as much as the chance arithmetic assumes.

HYPOTHESIS
----------
H350: the decoder's clock-search + checksum + agreement gates are, by themselves,
      specific enough that a high-contrast signal with destroyed timing does not
      FRAME_LOCK. FALSIFIED by any FRAME_LOCKED verdict in A29.

Each null is run at several `need` values, because `need` is the chance-cost knob and a
specificity claim is a claim about a particular setting of it.

PRIOR ART: permutation / surrogate-data testing (Theiler et al. 1992, "Testing for
nonlinearity in time series: the method of surrogate data") is exactly this idea and is
decades old. Applying it to a scanner-as-receiver is ordinary good practice, not research.
"""
import json, os, sys, argparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np                                       # noqa: E402
from PIL import Image                                    # noqa: E402
import h344_framed_optical as H                           # noqa: E402

Image.MAX_IMAGE_PIXELS = None
SCANS = os.path.join(os.path.dirname(os.path.dirname(HERE)), "artifacts", "printer", "scans")


def series_of(path, roi=None):
    return H.line_series(path, roi or H.PHONE_ROI)


def decode_series(series, shape, need=2, min_range=40.0, budget=0.30):
    """decode_searched's body, but fed a SERIES instead of a path, so a surrogate can be
    decoded by the identical code without writing a fake JPEG. Mirrors the original
    exactly; any divergence would make this a different detector and the test worthless."""
    rng = float(series.max() - series.min())
    thr = float(series.min() + rng / 2.0)
    bits = (series > thr).astype(int)
    runs = H._runs(bits)
    out = {"shape": list(shape), "series_len": int(len(series)),
           "range_dn": round(rng, 2), "n_runs": len(runs), "need": need}
    if rng < min_range:
        out.update(verdict="NO_FRAME", hypotheses_tried=0,
                   why="contrast %.2f DN below the %.1f DN floor" % (rng, min_range))
        return out
    if len(runs) < 6:
        out.update(verdict="NO_FRAME", hypotheses_tried=0,
                   why="only %d runs" % len(runs))
        return out
    hyp = H.clock_hypotheses(runs, budget=budget)
    tried = []
    for h in hyp:
        L = h["unit_lines"]
        sym = []
        for v, n in runs:
            sym += [v] * max(1, int(round(n / L)))
        head = max(1, int(round(runs[0][1] / L)))
        tail = max(1, int(round(runs[-1][1] / L)))
        core = sym[head:len(sym) - tail]
        good, hits = [], []
        for i in range(0, max(0, len(core) - H.FRAME_LEN + 1)):
            if core[i:i + len(H.SYNC)] != H.SYNC:
                continue
            data = 0
            for x in core[i + len(H.SYNC):i + len(H.SYNC) + H.NDATA]:
                data = (data << 1) | x
            got = 0
            for x in core[i + len(H.SYNC) + H.NDATA:i + H.FRAME_LEN]:
                got = (got << 1) | x
            hits.append({"at": i, "byte": data, "cksum_ok": got == H.cksum(data)})
            if got == H.cksum(data):
                good.append(data)
        tried.append({"unit_lines": L, "err": h["err_weighted"], "n_core": len(core),
                      "sync_hits": len(hits), "valid": len(good),
                      "bytes": sorted({hex(b) for b in good})})
        if len(good) >= need and len(set(good)) == 1:
            out.update(verdict="FRAME_LOCKED", byte=good[0], byte_hex=hex(good[0]),
                       unit_lines=L, valid_frames=len(good), hypotheses_tried=len(tried),
                       hypotheses_available=len(hyp), accepted_hypothesis=tried[-1])
            return out
    out.update(verdict="NO_FRAME", hypotheses_tried=len(tried),
               hypotheses_available=len(hyp),
               max_valid_any_hypothesis=max([t["valid"] for t in tried] or [0]),
               any_checksum_valid_byte=sorted({b for t in tried for b in t["bytes"]}),
               sync_hits_total=sum(t["sync_hits"] for t in tried))
    return out



# ---------------------------------------------------------------------------
# A31/A32 -- NULLS THAT ACTUALLY REACH GATE 3
# ---------------------------------------------------------------------------
# A28 and A29 above came back 0/6 and 0/32, and BOTH had `hypotheses_tried == 0`. They
# were rejected at gate 2, `clock_hypotheses`, not by the checksum. The reason is
# structural and worth writing down: `clock_hypotheses` searches unit lengths in
# [20, 400] lines and discards any L for which some run has `round(n/L) < 1`. A
# line-permuted series is almost all runs of length 1-2, so EVERY candidate L is
# discarded and the grid is empty. So the detector has THREE gates in series --
#   g1 contrast >= 40 DN, g2 a surviving clock hypothesis, g3 SYNC + 4-bit checksum +
#   `need` agreeing frames
# -- and until now NO null had reached g3. The published 0 false alarms, and my own first
# two arms, are all measurements of g1 and g2.
#
# A31 SYMBOL-BLOCK PERMUTATION. Cut the real series at the accepted unit length and
#     shuffle the BLOCKS. Run lengths stay multiples of the unit, so g2 passes with the
#     same clock; the bit sequence is randomised. g3 is then the only gate left.
# A32 SYNTHETIC RANDOM BITS at the measured unit length and the measured DN levels, with
#     matched additive noise. Costs no image decode, so it can be run hundreds of times
#     and yield an actual false-alarm RATE for g3 rather than a 0-of-small-n.
def surrogate_from_blocks(series, unit, rng):
    u = int(round(unit))
    nb = len(series) // u
    blocks = [series[i * u:(i + 1) * u].copy() for i in range(nb)]
    order = rng.permutation(nb)
    return np.concatenate([blocks[i] for i in order] + [series[nb * u:]])


def synthetic_series(nsym, unit, lo_dn, hi_dn, noise_dn, rng):
    bits = rng.integers(0, 2, size=nsym)
    u = int(round(unit))
    s = np.repeat(np.where(bits == 1, hi_dn, lo_dn).astype(float), u)
    return s + rng.normal(0.0, noise_dn, size=len(s))


def selftest():
    """The positive control: this reimplementation MUST reproduce the original decoder's
    verdict on a real transmission. If it does not, nothing below means anything."""
    res = {}
    p = os.path.join(SCANS, "h344f_tx_0x7E.jpg")
    if not os.path.exists(p):
        return {"ALL_PASS": False, "why": "reference frame missing: %s" % p}
    orig = H.decode_searched(p, need=2)
    s, sh = series_of(p)
    mine = decode_series(s, sh, need=2)
    res["orig_verdict"] = orig.get("verdict")
    res["mine_verdict"] = mine.get("verdict")
    res["orig_byte"] = orig.get("byte_hex")
    res["mine_byte"] = mine.get("byte_hex")
    res["verdicts_agree"] = orig.get("verdict") == mine.get("verdict")
    res["bytes_agree"] = orig.get("byte_hex") == mine.get("byte_hex")
    res["unit_lines_agree"] = orig.get("unit_lines") == mine.get("unit_lines")
    res["ALL_PASS"] = all(res[k] is True for k in
                          ("verdicts_agree", "bytes_agree", "unit_lines_agree"))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--needs", default="2,3")
    ap.add_argument("--perms", type=int, default=12)
    ap.add_argument("--synth", type=int, default=200)
    ap.add_argument("--seed", type=int, default=20261129)
    a = ap.parse_args()
    needs = [int(x) for x in a.needs.split(",")]
    R = {"hypothesis": "H350", "seed": a.seed,
         "utc": __import__("time").strftime("%Y-%m-%dT%H:%M:%SZ", __import__("time").gmtime())}
    R["positive_control"] = selftest()
    if not R["positive_control"].get("ALL_PASS"):
        R["ABORT"] = "the reimplemented decoder does not reproduce the original's verdict"
        print(json.dumps(R, indent=2, default=str))
        return 2

    nulls = ["h344f_null_static_dark.jpg", "h344f_null_static_bright.jpg",
             "h344f_null_screen_off.jpg"]
    txs = ["h344f_tx_0x00.jpg", "h344f_tx_0x01.jpg", "h344f_tx_0x7E.jpg",
           "h344f_tx_0xFF.jpg"]

    # ---- A28 floor off on the original nulls
    R["A28_floor_off"] = {"rows": [], "what_it_isolates":
                          "the 40 DN contrast gate, which rejected all 3 before the search"}
    for nm in nulls:
        p = os.path.join(SCANS, nm)
        if not os.path.exists(p):
            continue
        s, sh = series_of(p)
        for nd in needs:
            d = decode_series(s, sh, need=nd, min_range=0.0)
            R["A28_floor_off"]["rows"].append(
                {"frame": nm, "need": nd, "verdict": d["verdict"], "byte": d.get("byte_hex"),
                 "range_dn": d["range_dn"], "n_runs": d["n_runs"],
                 "hypotheses_tried": d.get("hypotheses_tried"),
                 "max_valid_any_hypothesis": d.get("max_valid_any_hypothesis"),
                 "any_checksum_valid_byte": d.get("any_checksum_valid_byte"),
                 "sync_hits_total": d.get("sync_hits_total")})

    # ---- A29 line-permuted real transmissions: the high-contrast null
    rng = np.random.default_rng(a.seed)
    R["A29_line_permuted"] = {"rows": [], "what_it_isolates":
                              "timing. contrast/histogram/line-count preserved, order destroyed"}
    for nm in txs:
        p = os.path.join(SCANS, nm)
        if not os.path.exists(p):
            continue
        s0, sh = series_of(p)
        truth = H.decode_searched(p, need=2)
        for k in range(a.perms):
            s = s0.copy()
            rng.shuffle(s)
            for nd in needs:
                d = decode_series(s, sh, need=nd, min_range=40.0)
                R["A29_line_permuted"]["rows"].append(
                    {"frame": nm, "perm": k, "need": nd, "verdict": d["verdict"],
                     "byte": d.get("byte_hex"), "true_byte": truth.get("byte_hex"),
                     "range_dn": d["range_dn"], "n_runs": d["n_runs"],
                     "hypotheses_tried": d.get("hypotheses_tried"),
                     "max_valid_any_hypothesis": d.get("max_valid_any_hypothesis")})

    # ---- A30 time-reversed real transmissions
    R["A30_reversed"] = {"rows": [], "what_it_isolates":
                         "SYNC asymmetry: a reversal must not decode to the sent byte"}
    for nm in txs:
        p = os.path.join(SCANS, nm)
        if not os.path.exists(p):
            continue
        s0, sh = series_of(p)
        truth = H.decode_searched(p, need=2)
        s = s0[::-1].copy()
        for nd in needs:
            d = decode_series(s, sh, need=nd, min_range=40.0)
            R["A30_reversed"]["rows"].append(
                {"frame": nm, "need": nd, "verdict": d["verdict"], "byte": d.get("byte_hex"),
                 "true_byte": truth.get("byte_hex"),
                 "decoded_the_sent_byte": d.get("byte_hex") == truth.get("byte_hex"),
                 "hypotheses_tried": d.get("hypotheses_tried"),
                 "max_valid_any_hypothesis": d.get("max_valid_any_hypothesis")})


    # ---- A31 symbol-block permutation: a null that reaches gate 3
    R["A31_symbol_block_permuted"] = {"rows": [], "what_it_isolates":
        "gate 3 only -- SYNC + 4-bit checksum + agreement. clock structure preserved."}
    for nm in txs:
        p = os.path.join(SCANS, nm)
        if not os.path.exists(p):
            continue
        s0, sh = series_of(p)
        truth = H.decode_searched(p, need=2)
        unit = truth.get("unit_lines") or 43.5
        for k in range(a.perms):
            s = surrogate_from_blocks(s0, unit, rng)
            for nd in needs:
                d = decode_series(s, sh, need=nd, min_range=40.0)
                R["A31_symbol_block_permuted"]["rows"].append(
                    {"frame": nm, "perm": k, "need": nd, "verdict": d["verdict"],
                     "byte": d.get("byte_hex"), "true_byte": truth.get("byte_hex"),
                     "unit_used": unit, "range_dn": d["range_dn"], "n_runs": d["n_runs"],
                     "hypotheses_tried": d.get("hypotheses_tried"),
                     "hypotheses_available": d.get("hypotheses_available"),
                     "max_valid_any_hypothesis": d.get("max_valid_any_hypothesis"),
                     "sync_hits_total": d.get("sync_hits_total")})

    # ---- A32 synthetic random bits: the false-alarm RATE for gate 3
    s0, sh0 = series_of(os.path.join(SCANS, txs[2]))
    lo_dn, hi_dn = float(np.percentile(s0, 5)), float(np.percentile(s0, 95))
    noise = float(np.std(s0[s0 > (lo_dn + hi_dn) / 2.0]))
    nsym = int(len(s0) / 43.5)
    R["A32_synthetic_random_bits"] = {
        "rows": [], "lo_dn": round(lo_dn, 2), "hi_dn": round(hi_dn, 2),
        "noise_dn": round(noise, 2), "nsym": nsym, "unit_lines": 43.5,
        "what_it_isolates": "gate 3 false-alarm rate on random data with a valid clock"}
    for k in range(a.synth):
        s = synthetic_series(nsym, 43.5, lo_dn, hi_dn, noise, rng)
        for nd in needs:
            d = decode_series(s, (len(s), 1), need=nd, min_range=40.0)
            R["A32_synthetic_random_bits"]["rows"].append(
                {"trial": k, "need": nd, "verdict": d["verdict"], "byte": d.get("byte_hex"),
                 "hypotheses_tried": d.get("hypotheses_tried"),
                 "max_valid_any_hypothesis": d.get("max_valid_any_hypothesis"),
                 "sync_hits_total": d.get("sync_hits_total")})

    def fa(rows):
        n = len(rows)
        f = sum(1 for r in rows if r["verdict"] == "FRAME_LOCKED")
        return {"n": n, "false_locks": f, "rate": round(f / n, 4) if n else None}
    R["summary"] = {
        "A28_floor_off": fa(R["A28_floor_off"]["rows"]),
        "A29_line_permuted": fa(R["A29_line_permuted"]["rows"]),
        "A30_reversed": fa(R["A30_reversed"]["rows"]),
        "A31_symbol_block_permuted": fa(R["A31_symbol_block_permuted"]["rows"]),
        "A32_synthetic_random_bits": fa(R["A32_synthetic_random_bits"]["rows"]),
    }
    def reached_g3(rows):
        n = sum(1 for r in rows if (r.get("hypotheses_tried") or 0) > 0)
        return {"n_rows": len(rows), "reached_gate3": n,
                "frac": round(n / len(rows), 3) if rows else None}
    R["summary"]["GATE3_REACH"] = {
        "A28_floor_off": reached_g3(R["A28_floor_off"]["rows"]),
        "A29_line_permuted": reached_g3(R["A29_line_permuted"]["rows"]),
        "A30_reversed": reached_g3(R["A30_reversed"]["rows"]),
        "A31_symbol_block_permuted": reached_g3(R["A31_symbol_block_permuted"]["rows"]),
        "A32_synthetic_random_bits": reached_g3(R["A32_synthetic_random_bits"]["rows"]),
        "_why": "a 0 false-alarm count from an arm with reached_gate3 == 0 measures the "
                "contrast gate or the clock-hypothesis generator, NOT the checksum"}
    R["summary"]["A30_decoded_sent_byte_after_reversal"] = sum(
        1 for r in R["A30_reversed"]["rows"] if r.get("decoded_the_sent_byte"))
    g3 = [r for arm in ("A31_symbol_block_permuted", "A32_synthetic_random_bits")
          for r in R[arm]["rows"] if (r.get("hypotheses_tried") or 0) > 0]
    g3_fl = sum(1 for r in g3 if r["verdict"] == "FRAME_LOCKED")
    R["GATE3_FALSE_ALARM"] = {"trials_that_reached_gate3": len(g3),
                              "false_locks": g3_fl,
                              "rate": round(g3_fl / len(g3), 5) if g3 else None,
                              "by_need": {nd: {"n": sum(1 for r in g3 if r["need"] == nd),
                                               "fl": sum(1 for r in g3 if r["need"] == nd
                                                         and r["verdict"] == "FRAME_LOCKED")}
                                          for nd in needs}}
    R["H350_falsified"] = (R["summary"]["A31_symbol_block_permuted"]["false_locks"] > 0)
    R["verdict"] = ("H350 HOLDS -- the clock+checksum+agreement gates are specific to "
                    "timing, not just contrast"
                    if not R["H350_falsified"] else
                    "H350 FALSIFIED -- a high-contrast frame with destroyed timing "
                    "FRAME_LOCKED; the lock is not evidence of a clock")
    with open(a.out, "w") as f:
        json.dump(R, f, indent=2, default=str)
    print(json.dumps({"positive_control": R["positive_control"]["ALL_PASS"],
                      "summary": R["summary"], "gate3": R["GATE3_FALSE_ALARM"],
                      "verdict": R["verdict"]},
                     indent=2, default=str))
    print("full receipt -> %s" % a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
