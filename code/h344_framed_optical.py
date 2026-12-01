#!/usr/bin/env python3
"""H344 -- a FRAMED optical channel from the S20 panel into the Canon TS6300 scan CCD.

Lane side1_20261129T194301Z, 2026-11-29, request 25b90a8a. Continues H343, which proved
the link exists and attributed it: the panel backlight moves the handset's footprint in a
returned frame by +212.8 DN while the camera torch moves it by 0.0 DN, and a bare-glass
ROI moves by <0.7 DN across the same five cells.

THE CLOCK IS THE CARRIAGE
-------------------------
One scan is not one sample. The CCD images one LINE at a time while the carriage travels,
so the LINE INDEX of a returned frame is a TIME axis -- measured here at ~141 lines/s for a
full-bed 75 dpi sweep. The handset occupies ~307 of the 877 lines, so there is a ~2.2 s
window in which the receiver can see the emitter at all, and everything about the frame
format is dictated by that window. (Line-index-as-time is already in this repo:
ts6300_flicker.py, ts6300_sweep_ambient.py. Nothing new is claimed about the idea.)

FRAME
-----
    SYNC(7) = 1110010  -- the length-7 Barker code, chosen for its autocorrelation
    DATA(8) = the payload byte, MSB first
    CKSUM(4) = (high nibble + low nibble) mod 16, MSB first
    = 19 symbols. At the measured 45.6 ms floor-plus-margin symbol period that is 866 ms,
    so a 2.2 s window holds at least TWO complete frames at ANY alignment. The frame is
    repeated back to back for the whole sweep, which is why the receiver never needs to
    know when the scan started -- it recovers period and phase from the data.

RECEIVER
--------
Matched filter over (period_in_lines, phase): for every candidate it demodulates, scores
the 7-bit sync correlation, and keeps the best. Period is SEARCHED, not assumed, so a
sweep that ran at a different speed than the last one still decodes and a wrong assumed
period cannot be mistaken for a bad channel.

WHAT IT CANNOT TELL YOU
-----------------------
It cannot distinguish the panel from any other light source that happens to vary at the
same rate inside the same ROI; the control for that is a scan with the keyer stopped, which
must decode NOTHING. It scores against the EMITTER'S OWN LOG, not against the bits this
module meant to send, so a keyer that dropped a symbol is counted as a keyer fault and not
as a channel success.
"""
from __future__ import annotations
import json, os, subprocess, sys, time, argparse, itertools
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SCANS = os.path.join(REPO, "artifacts", "printer", "scans")
DEV = os.environ.get("TS6300_ADB")
KEYER = "/data/local/tmp/h344_keyer.sh"
SYNC = [1, 1, 1, 0, 0, 1, 0]
NDATA, NCK = 8, 4
FRAME_LEN = len(SYNC) + NDATA + NCK          # 19
PHONE_ROI = (0.02, 0.50, 0.72, 0.98)   # MEASURED off h344_tx_A5: modulation spans lines
#  1..457 and columns 446..636, i.e. the handset is larger than the H343 ROI and runs to
#  the frame edge. 457 usable lines is what makes need=3 fit at the 28.8 ms symbol floor.
EMPTY_ROI = (0.75, 0.98, 0.55, 0.95)


def sh(cmd, timeout=60):
    adb = ["adb", "-s", DEV] if DEV else ["adb"]
    r = subprocess.run(adb + ["shell", "su 0 sh -c " + _q(cmd)],
                       capture_output=True, text=True, timeout=timeout,
                       stdin=subprocess.DEVNULL)
    return r.returncode, r.stdout.strip(), r.stderr.strip()


def _q(s):
    return "'" + s.replace("'", "'\\''") + "'"


def cksum(byte):
    return ((byte >> 4) + (byte & 0xF)) % 16


def frame_bits(byte):
    bits = list(SYNC)
    bits += [(byte >> (7 - i)) & 1 for i in range(8)]
    c = cksum(byte)
    bits += [(c >> (3 - i)) & 1 for i in range(4)]
    return bits


# ---------------------------------------------------------------- transmitter
def start_keyer(byte, symus=20000, seconds=45.0):
    bits = "".join(str(b) for b in frame_bits(byte))
    per_sym = (symus / 1e6) + 0.0256          # measured overhead, 24-28 ms, see H344 cal
    reps = max(2, int(seconds / (per_sym * FRAME_LEN)) + 1)
    log = "/data/local/tmp/h344_tx.log"
    sh(f"nohup {KEYER} {bits} {symus} {reps} {log} >/dev/null 2>&1 &")
    return {"bits": bits, "byte": byte, "symus": symus, "reps": reps,
            "expected_symbol_s": round(per_sym, 5), "log": log,
            "expected_run_s": round(per_sym * FRAME_LEN * reps, 2)}


def read_tx_log(log="/data/local/tmp/h344_tx.log"):
    rc, out, _ = sh(f"cat {log}")
    d = {}
    for line in out.splitlines():
        p = line.split()
        if len(p) >= 2:
            d[p[0]] = p[1]
    if "start" in d and "end" in d:
        d["elapsed_s"] = round(float(d["end"]) - float(d["start"]), 3)
    return d


def stop_keyer():
    rc, out, err = sh("pkill -f h344_keyer.sh >/dev/null 2>&1; echo 2648 > "
                      "/sys/class/backlight/panel/brightness; echo STOPPED")
    return out or err or "rc=%d" % rc


# ---------------------------------------------------------------- receiver
def line_series(path, roi=PHONE_ROI):
    a = np.asarray(Image.open(path).convert("L")).astype(float)
    h, w = a.shape
    y0, y1, x0, x1 = roi
    band = a[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
    return band.mean(axis=1), a.shape


def demod(series, period, phase, nsym):
    """Mean of each symbol's middle 60%, so a transition never lands in a decision."""
    vals = []
    for k in range(nsym):
        s = phase + k * period
        lo = int(round(s + 0.2 * period))
        hi = int(round(s + 0.8 * period))
        if hi <= lo or hi > len(series):
            return None
        vals.append(series[lo:hi].mean())
    return np.array(vals)


# ---------------------------------------------------------------------------
# WHY decode() IS NOT THE DECODER, AND WHAT MEASURING IT AGAINST NOTHING COST
# ---------------------------------------------------------------------------
# Aimed at `h342_baseline_scene.jpg` -- a frame taken BEFORE the keyer existed, with the
# handset's backlight static -- the single-frame correlator below returned
# **sync_score 7.0 of 7, a perfect lock**, at period 8.633 lines. It had to: with period
# and phase both free, a 7-bit pattern is findable in almost any noisy series, and the
# search visits tens of thousands of candidates. The 4-bit checksum is the only thing
# that refused (cksum_ok false), and a 4-bit checksum passes 1 candidate in 16 by chance,
# so over that many candidates a FRAME_LOCKED verdict on pure noise is not unlikely, it is
# near certain.
#
# So single-frame decode() is kept ONLY as the inner matched filter, and the verdict comes
# from decode_repeated(), which adds the two things a noise fit cannot supply:
#   (1) REPETITION on one lattice -- the same period and phase must carry >= `need`
#       consecutive frames whose checksums all pass AND whose payload bytes all agree.
#       Chance cost is (1/16)^need for the checksums alone, before the agreement term.
#   (2) AN OPEN EYE -- the worst '1' must sit above the best '0' by a real margin of the
#       observed range. Noise has no eye; a keyed panel at 212 DN has an enormous one.
# Both gates are then aimed at a NULL CORPUS of frames captured with the emitter static,
# and the false-alarm count is reported with every positive. A detector that has never
# been aimed at nothing has not been measured.
def decode(path, roi=PHONE_ROI, period_range=(3.0, 20.0), period_steps=170):
    series, shape = line_series(path, roi)
    n = len(series)
    rng = float(series.max() - series.min())
    thr = float(series.min() + rng / 2.0)
    sync = np.array(SYNC) * 2.0 - 1.0
    best = None
    for period in np.linspace(period_range[0], period_range[1], period_steps):
        maxsym = int((n - 1) / period)
        if maxsym < FRAME_LEN:
            continue
        for phase in range(0, int(n - FRAME_LEN * period)):
            v = demod(series, period, phase, FRAME_LEN)
            if v is None:
                continue
            b = (v > thr).astype(float) * 2.0 - 1.0
            score = float(np.dot(b[:len(SYNC)], sync))
            if best is None or score > best["sync_score"] or (
                    score == best["sync_score"] and abs(v[:len(SYNC)] - thr).min() >
                    best["sync_margin"]):
                bits = (v > thr).astype(int).tolist()
                data = 0
                for x in bits[len(SYNC):len(SYNC) + NDATA]:
                    data = (data << 1) | x
                got = 0
                for x in bits[len(SYNC) + NDATA:]:
                    got = (got << 1) | x
                best = {"sync_score": score, "period_lines": round(float(period), 3),
                        "phase_line": phase, "bits": bits, "byte": data,
                        "cksum_rx": got, "cksum_calc": cksum(data),
                        "cksum_ok": got == cksum(data),
                        "sync_margin": float(abs(v[:len(SYNC)] - thr).min()),
                        "levels": [round(float(x), 2) for x in v]}
    if best is None:
        return {"verdict": "NO_FRAME_SEARCHABLE", "series_len": n, "range_dn": round(rng, 2)}
    best["threshold_dn"] = round(thr, 2)
    best["range_dn"] = round(rng, 2)
    best["series_len"] = n
    best["shape"] = list(shape)
    # A channel with no contrast cannot carry a frame no matter what the correlator says.
    best["verdict"] = ("FRAME_LOCKED" if best["sync_score"] == len(SYNC) and best["cksum_ok"]
                       and best["range_dn"] >= 20.0
                       else "SYNC_ONLY" if best["sync_score"] == len(SYNC) and best["range_dn"] >= 20.0
                       else "NO_FRAME")
    return best



def decode_repeated(path, roi=PHONE_ROI, period_range=(3.0, 20.0), period_steps=170,
                    need=3, min_range=20.0, min_eye=0.25):
    """The real receiver. Returns a verdict that a null frame has to be able to fail."""
    series, shape = line_series(path, roi)
    n = len(series)
    rng = float(series.max() - series.min())
    thr = float(series.min() + rng / 2.0)
    sync = np.array(SYNC) * 2.0 - 1.0
    cands = []
    for period in np.linspace(period_range[0], period_range[1], period_steps):
        span = FRAME_LEN * period
        if need * span > n - 1:
            continue
        for phase in range(0, int(n - need * span)):
            ok, bytes_seen, eyes, syncs = True, [], [], []
            for f in range(need):
                v = demod(series, period, phase + f * span, FRAME_LEN)
                if v is None:
                    ok = False
                    break
                bits = (v > thr).astype(int)
                sc = float(np.dot(bits.astype(float)[:len(SYNC)] * 2 - 1, sync))
                if sc != len(SYNC):
                    ok = False
                    break
                data = 0
                for x in bits[len(SYNC):len(SYNC) + NDATA]:
                    data = (data << 1) | int(x)
                got = 0
                for x in bits[len(SYNC) + NDATA:]:
                    got = (got << 1) | int(x)
                if got != cksum(data):
                    ok = False
                    break
                ones = v[bits == 1]
                zeros = v[bits == 0]
                if len(ones) == 0 or len(zeros) == 0:
                    ok = False
                    break
                eye = (ones.min() - zeros.max()) / rng if rng > 0 else 0.0
                bytes_seen.append(data)
                eyes.append(float(eye))
                syncs.append(sc)
            if ok and len(set(bytes_seen)) == 1 and min(eyes) >= min_eye:
                cands.append({"period_lines": round(float(period), 3), "phase_line": phase,
                              "byte": bytes_seen[0], "frames_agreeing": need,
                              "eye_min": round(min(eyes), 4), "sync_scores": syncs})
    out = {"series_len": n, "shape": list(shape), "range_dn": round(rng, 2),
           "threshold_dn": round(thr, 2), "need": need, "min_eye": min_eye,
           "candidates": len(cands)}
    if not cands or rng < min_range:
        out["verdict"] = "NO_FRAME"
        out["why"] = ("contrast %.2f DN below the %.1f DN floor" % (rng, min_range)
                      if rng < min_range else
                      "no lattice carried %d consecutive checksum-valid agreeing frames "
                      "with an open eye" % need)
        return out
    best = max(cands, key=lambda c: (c["eye_min"], -abs(c["period_lines"] - 9.0)))
    byte_votes = {}
    for c in cands:
        byte_votes[c["byte"]] = byte_votes.get(c["byte"], 0) + 1
    out.update(best)
    out["byte_votes"] = {hex(k): v for k, v in sorted(byte_votes.items(),
                                                      key=lambda kv: -kv[1])}
    out["unanimous"] = len(byte_votes) == 1
    out["verdict"] = "FRAME_LOCKED"
    return out


def null_corpus_fa(paths, roi=PHONE_ROI, **kw):
    """Aim the receiver at frames taken with the emitter STATIC. Every FRAME_LOCKED here
    is a false alarm, and the number is the only honest denominator for a positive."""
    rows = []
    for p in paths:
        try:
            d = decode_repeated(p, roi=roi, **kw)
        except Exception as e:
            d = {"verdict": "ERROR", "error": f"{type(e).__name__}: {e}"}
        rows.append({"frame": os.path.basename(p), "verdict": d.get("verdict"),
                     "range_dn": d.get("range_dn"), "candidates": d.get("candidates"),
                     "byte": hex(d["byte"]) if "byte" in d else None,
                     "why": d.get("why")})
    fa = sum(1 for r in rows if r["verdict"] == "FRAME_LOCKED")
    return {"n": len(rows), "false_alarms": fa,
            "fa_rate": round(fa / max(1, len(rows)), 4), "rows": rows}



# ---------------------------------------------------------------------------
# H344c -- THE RUN-LENGTH RECEIVER, and why the fixed-period one could not work
# ---------------------------------------------------------------------------
# decode_repeated() searches a UNIFORM symbol period in lines. Measured against three real
# transmissions (0xA5, 0x3C, 0xF0 at the 30.6 ms symbol floor) it returned NO_FRAME on all
# three while the ROI range was 222 DN -- i.e. the link was plainly keying and the receiver
# was the thing that was broken. The run lengths say why: the emitter is a /system/bin/sh
# loop whose period is `usleep` plus 24-28 ms of fork-free loop overhead, and that overhead
# is scheduler noise. One frame's observed line-runs were
#   8 4 8 51 11 4 8 8 4 8 11 8 8 54 12 8 4 8 3 8 12 4 7 51 ...
# against an ideal cyclic [8L, 2L, L, L, L, 2L, L, L]. The LONG runs are faithful (51, 54,
# 51 against a predicted 8L) but the single-symbol runs scatter over 3..12 lines, so no one
# period fits the whole frame and a uniform-clock correlator is searching for something
# that is not there.
#
# So the clock comes OUT of the signal instead of into it. Each run is independently
# quantised to the nearest integer multiple of a unit L, and L itself is fitted by
# minimising total rounding error across the runs. Jitter in any single symbol is then
# absorbed by its own run rather than accumulating along the frame. This is ordinary
# self-clocking run-length decoding -- the same idea as every RLL channel code and as
# Manchester clock recovery; NO NOVELTY IS CLAIMED for the method. What is new here is only
# that the clock being recovered is a stepper-driven scanner carriage.
def _runs(bits):
    out = []
    cur, n = int(bits[0]), 1
    for x in bits[1:]:
        if int(x) == cur:
            n += 1
        else:
            out.append((cur, n))
            cur, n = int(x), 1
    out.append((cur, n))
    return out


def fit_unit(runs, lo=2.0, hi=400.0, steps=7961, budget=0.08):
    """L quantising the runs, with the error WEIGHTED BY RUN LENGTH.

    THE UNWEIGHTED VERSION PICKED A HALF-HARMONIC AND THAT COST THREE DECODES.
    Measured on the real 0xA5 frame, the runs were
        1:51 0:11 1:4 0:8 1:8 0:4 1:8 0:11 1:8 0:8
    against an ideal cyclic [8,2,1,1,1,2,1,1,1,1] -- structurally an exact match, and
    L = 121/19 = 6.37 lines rounds every one of the ten runs correctly. The unweighted fit
    chose L = 3.92 instead, because the short runs happen to be near-exact multiples of
    ~3.9 and there are more of them, and at 3.92 the long run becomes 13 symbols instead of
    8, which destroys the frame. Mean unweighted error is minimised by a SMALLER L almost
    always: halving L halves every residual's scale while doubling the symbol count, and
    nothing in that objective knows that a 51-line run constrains the clock ~13x more
    tightly than a 4-line one. Weighting each residual by its own run length says so, and
    the larger-L tie-break kills the remaining 2L/L degeneracy.
    """
    # AND WEIGHTING ALONE WAS STILL NOT ENOUGH. At 600 dpi the runs came back
    #   1:590 0:156 1:82 0:82 1:82 0:81 1:75 0:164 1:82 0:81 1:633 ...
    # which is the ideal cycle at L = 81.5 lines to within a few percent -- and the
    # weighted objective still chose L = 20.39, exactly L/4, because every run is a
    # near-multiple of a quarter of the unit too. ANY minimum-residual objective is
    # degenerate under L -> L/k: the residuals shrink with L while the symbol count grows,
    # and the objective has no term that cares. So the rule is not "minimise error", it is
    # **the LARGEST L whose error is inside the budget**, which is the only one of the
    # harmonic family that can be the true symbol period.
    #
    # The FIRST and LAST runs are excluded from the fit: the carriage enters and leaves the
    # handset's footprint mid-symbol, so both are truncated by geometry and neither is a
    # measurement of the clock. Including the truncated head is what pushed the 590-line
    # run to a residual of 0.24 and made the honest L look worse than its own quarter.
    mid = runs[1:-1] if len(runs) > 4 else runs
    tot_n = float(sum(n for _, n in mid)) or 1.0
    cands = []
    for L in np.linspace(hi, lo, steps):        # DESCENDING: first acceptable L wins
        err, ok, total = 0.0, True, 0
        for _, n in mid:
            k = n / L
            r = round(k)
            if r < 1:
                ok = False
                break
            err += n * abs(k - r)
            total += r
        if not ok:
            continue
        e = err / tot_n
        cands.append((L, e, total))
        if e <= budget:
            return {"unit_lines": round(float(L), 3), "err_weighted": round(e, 4),
                    "err_per_run": round(e, 4), "symbols": total,
                    "rule": "largest L inside the %.2f weighted-error budget" % budget,
                    "fitted_on_runs": len(mid),
                    "excluded": "first and last run (truncated by the carriage's entry "
                                "and exit from the footprint)"}
    if not cands:
        return None
    L, e, total = min(cands, key=lambda c: c[1])
    return {"unit_lines": round(float(L), 3), "err_weighted": round(e, 4),
            "err_per_run": round(e, 4), "symbols": total,
            "rule": "NO L met the %.2f budget; this is the global minimum and the frame "
                    "should be treated as unlocked" % budget,
            "fitted_on_runs": len(mid)}


def decode_runlength(path, roi=None, need=2, min_range=40.0, max_err=0.22, budget=0.08):
    roi = roi or PHONE_ROI
    series, shape = line_series(path, roi)
    rng = float(series.max() - series.min())
    thr = float(series.min() + rng / 2.0)
    bits = (series > thr).astype(int)
    runs = _runs(bits)
    out = {"shape": list(shape), "series_len": int(len(series)),
           "range_dn": round(rng, 2), "threshold_dn": round(thr, 2),
           "n_runs": len(runs), "runs": [[int(v), int(n)] for v, n in runs],
           "need": need}
    if rng < min_range:
        out["verdict"] = "NO_FRAME"
        out["why"] = "contrast %.2f DN below the %.1f DN floor" % (rng, min_range)
        return out
    if len(runs) < 6:
        out["verdict"] = "NO_FRAME"
        out["why"] = "only %d runs: nothing is keying in this ROI" % len(runs)
        return out
    fit = fit_unit(runs, budget=budget)
    out["fit"] = fit
    if fit is None or fit["err_per_run"] > max_err:
        out["verdict"] = "NO_CLOCK"
        out["why"] = ("no unit length quantises these runs (best mean rounding error %s "
                      "> %.2f)" % (fit and fit["err_per_run"], max_err))
        return out
    L = fit["unit_lines"]
    sym = []
    for v, n in runs:
        sym += [v] * max(1, int(round(n / L)))
    out["symbols"] = sym
    out["n_symbols"] = len(sym)
    # The FIRST and LAST runs are truncated by the edge of the carriage's view of the
    # handset, so their lengths are not trustworthy; drop them before framing.
    core = sym[max(1, int(round(runs[0][1] / L))):len(sym) - max(1, int(round(runs[-1][1] / L)))]
    out["core_symbols"] = core
    hits = []
    for i in range(0, max(0, len(core) - FRAME_LEN + 1)):
        if core[i:i + len(SYNC)] != SYNC:
            continue
        d = core[i + len(SYNC):i + len(SYNC) + NDATA]
        c = core[i + len(SYNC) + NDATA:i + FRAME_LEN]
        if len(d) < NDATA or len(c) < NCK:
            continue
        data = 0
        for x in d:
            data = (data << 1) | x
        got = 0
        for x in c:
            got = (got << 1) | x
        hits.append({"at": i, "byte": data, "cksum_rx": got,
                     "cksum_ok": got == cksum(data)})
    out["sync_hits"] = hits
    good = [h for h in hits if h["cksum_ok"]]
    out["valid_frames"] = len(good)
    if len(good) < need:
        out["verdict"] = "NO_FRAME"
        out["why"] = ("%d sync hits, %d with a valid checksum, need %d"
                      % (len(hits), len(good), need))
        return out
    bytes_seen = sorted({h["byte"] for h in good})
    out["bytes_seen"] = [hex(b) for b in bytes_seen]
    if len(bytes_seen) > 1:
        out["verdict"] = "FRAME_DISAGREEMENT"
        out["why"] = "%d valid frames but they disagree: %s" % (len(good), out["bytes_seen"])
        return out
    out["byte"] = bytes_seen[0]
    out["byte_hex"] = hex(bytes_seen[0])
    out["verdict"] = "FRAME_LOCKED"
    return out


def null_runlength(paths, roi=None, **kw):
    rows = []
    for p in paths:
        try:
            d = decode_runlength(p, roi=roi, **kw)
        except Exception as e:
            d = {"verdict": "ERROR", "error": "%s: %s" % (type(e).__name__, e)}
        rows.append({"frame": os.path.basename(p), "verdict": d.get("verdict"),
                     "range_dn": d.get("range_dn"), "n_runs": d.get("n_runs"),
                     "valid_frames": d.get("valid_frames"),
                     "byte": d.get("byte_hex"), "why": d.get("why")})
    fa = sum(1 for r in rows if r["verdict"] == "FRAME_LOCKED")
    return {"n": len(rows), "false_alarms": fa,
            "fa_rate": round(fa / max(1, len(rows)), 4), "rows": rows}



# ---------------------------------------------------------------------------
# H344f -- SEARCH THE CLOCK, DO NOT COMMIT TO IT, AND PAY FOR THE SEARCH
# ---------------------------------------------------------------------------
# decode_runlength() commits to ONE unit length and then frames with it. That locked 0xA5
# and 0x5A on the first try (2 valid agreeing frames each) and lost 0x3C, whose jitter put
# the true L a hair outside the 0.08 error budget so the fitter fell back to a harmonic at
# 7.45 lines. The fix is not a looser budget -- that re-admits the harmonics. It is to
# treat the clock as a HYPOTHESIS SET: walk the local minima of the weighted error from
# longest to shortest, attempt the frame decode at each, and accept the first L that yields
# `need` checksum-valid frames all carrying the same byte.
#
# That is legitimate because the acceptance test (7-bit sync + 4-bit checksum + k-fold
# agreement) is INDEPENDENT of the clock fit -- but it is not free: trying H hypotheses
# multiplies the chance of a spurious accept by about H. So the number tried is reported
# with every verdict, and the SAME procedure is aimed at the null corpus, where every
# FRAME_LOCKED is a false alarm. A detector whose search cost is not in its own denominator
# is not measured.
def clock_hypotheses(runs, lo=20.0, hi=400.0, steps=7601, budget=0.30, keep=40):
    mid = runs[1:-1] if len(runs) > 4 else runs
    tot_n = float(sum(n for _, n in mid)) or 1.0
    grid = []
    for L in np.linspace(hi, lo, steps):
        err, ok = 0.0, True
        for _, n in mid:
            k = n / L
            r = round(k)
            if r < 1:
                ok = False
                break
            err += n * abs(k - r)
        if ok:
            grid.append((float(L), err / tot_n))
    # local minima only: a basin, not every grid point in it
    hyp = []
    for i, (L, e) in enumerate(grid):
        if e > budget:
            continue
        lo_ok = i == 0 or grid[i - 1][1] >= e
        hi_ok = i == len(grid) - 1 or grid[i + 1][1] >= e
        if lo_ok and hi_ok:
            hyp.append({"unit_lines": round(L, 3), "err_weighted": round(e, 4)})
    return hyp[:keep]


def decode_searched(path, roi=None, need=2, min_range=40.0, budget=0.30):
    roi = roi or PHONE_ROI
    series, shape = line_series(path, roi)
    rng = float(series.max() - series.min())
    thr = float(series.min() + rng / 2.0)
    bits = (series > thr).astype(int)
    runs = _runs(bits)
    out = {"shape": list(shape), "series_len": int(len(series)),
           "range_dn": round(rng, 2), "n_runs": len(runs), "need": need,
           "runs": [[int(v), int(n)] for v, n in runs]}
    if rng < min_range:
        out.update(verdict="NO_FRAME",
                   why="contrast %.2f DN below the %.1f DN floor" % (rng, min_range),
                   hypotheses_tried=0)
        return out
    if len(runs) < 6:
        out.update(verdict="NO_FRAME", hypotheses_tried=0,
                   why="only %d runs: nothing is keying in this ROI" % len(runs))
        return out
    hyp = clock_hypotheses(runs, budget=budget)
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
        for i in range(0, max(0, len(core) - FRAME_LEN + 1)):
            if core[i:i + len(SYNC)] != SYNC:
                continue
            data = 0
            for x in core[i + len(SYNC):i + len(SYNC) + NDATA]:
                data = (data << 1) | x
            got = 0
            for x in core[i + len(SYNC) + NDATA:i + FRAME_LEN]:
                got = (got << 1) | x
            hits.append({"at": i, "byte": data, "cksum_ok": got == cksum(data)})
            if got == cksum(data):
                good.append(data)
        tried.append({"unit_lines": L, "err": h["err_weighted"], "n_core": len(core),
                      "sync_hits": len(hits), "valid": len(good),
                      "bytes": sorted({hex(b) for b in good})})
        if len(good) >= need and len(set(good)) == 1:
            out.update(verdict="FRAME_LOCKED", byte=good[0], byte_hex=hex(good[0]),
                       unit_lines=L, err_weighted=h["err_weighted"],
                       valid_frames=len(good), n_core=len(core),
                       hypotheses_tried=len(tried), hypotheses_available=len(hyp),
                       sync_hits=hits, accepted_hypothesis=tried[-1])
            return out
    out.update(verdict="NO_FRAME", hypotheses_tried=len(tried),
               hypotheses_available=len(hyp), attempts=tried[:12],
               why="no clock hypothesis in %d candidates yielded %d checksum-valid "
                   "frames agreeing on one byte" % (len(hyp), need))
    return out


def null_searched(paths, roi=None, **kw):
    rows = []
    for p in paths:
        try:
            d = decode_searched(p, roi=roi, **kw)
        except Exception as e:
            d = {"verdict": "ERROR", "error": "%s: %s" % (type(e).__name__, e)}
        rows.append({"frame": os.path.basename(p), "verdict": d.get("verdict"),
                     "range_dn": d.get("range_dn"), "n_runs": d.get("n_runs"),
                     "hypotheses_tried": d.get("hypotheses_tried"),
                     "byte": d.get("byte_hex"), "why": d.get("why")})
    fa = sum(1 for r in rows if r["verdict"] == "FRAME_LOCKED")
    return {"n": len(rows), "false_alarms": fa,
            "fa_rate": round(fa / max(1, len(rows)), 4),
            "hypotheses_total": sum(r.get("hypotheses_tried") or 0 for r in rows),
            "rows": rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["tx", "decode", "decode1", "rl", "nullrl", "sr", "nullsr", "stop", "null"])
    ap.add_argument("--need", type=int, default=3)
    ap.add_argument("--frames", nargs="*", default=[])
    ap.add_argument("--byte", type=lambda s: int(s, 0), default=0xA5)
    ap.add_argument("--symus", type=int, default=20000)
    ap.add_argument("--seconds", type=float, default=45.0)
    ap.add_argument("--frame")
    ap.add_argument("--roi", default="phone", choices=["phone", "empty"])
    a = ap.parse_args()
    roi = PHONE_ROI if a.roi == "phone" else EMPTY_ROI
    if a.cmd == "tx":
        print(json.dumps(start_keyer(a.byte, a.symus, a.seconds), indent=2))
    elif a.cmd == "stop":
        print(json.dumps({"stop": stop_keyer(), "tx_log": read_tx_log()}, indent=2))
    elif a.cmd == "decode1":
        print(json.dumps(decode(a.frame, roi), indent=2))
    elif a.cmd == "decode":
        print(json.dumps(decode_repeated(a.frame, roi, need=a.need), indent=2))
    elif a.cmd == "rl":
        print(json.dumps(decode_runlength(a.frame, roi, need=a.need), indent=2))
    elif a.cmd == "sr":
        print(json.dumps(decode_searched(a.frame, roi, need=a.need), indent=2))
    elif a.cmd == "nullsr":
        print(json.dumps(null_searched(a.frames, roi=roi, need=a.need), indent=2))
    elif a.cmd == "nullrl":
        print(json.dumps(null_runlength(a.frames, roi=roi, need=a.need), indent=2))
    elif a.cmd == "null":
        print(json.dumps(null_corpus_fa(a.frames, roi=roi, need=a.need), indent=2))


if __name__ == "__main__":
    main()
