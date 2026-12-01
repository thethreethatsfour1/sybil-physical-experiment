#!/usr/bin/env python3
"""H343 -- the S20 as a COMMANDED optical emitter on the Canon platen, measured by the
Canon's own CCD, with the factorial control that says WHICH emitter did it.

Lane side1_20261129T194301Z, 2026-11-29, request 25b90a8a.

WHY
---
The prior triad result ("brightness code 1,0,1,0 recovered 4/4, ~96 DN separation") was
handed to this lane as a baseline to re-establish. The first A/B here moved the frame by
+214 DN mean in the phone's footprint -- but it moved TWO emitters at once (panel
backlight AND the camera torch LED), so it is "more light", not an attribution. This
module runs the 2x2 that separates them and keeps every raw frame.

EMITTER, and why it is a sysfs write and not `settings put`
-----------------------------------------------------------
/sys/class/backlight/panel/brightness (0..48600) and
/sys/class/leds/torch-sec1/brightness (0..15), both root-writable on this handset
(measured 19:49Z: 2648 -> 48600 -> 2648, readback confirmed). A `settings put` round trip
through adb costs 50-150 ms and cannot key a symbol shorter than that; a sysfs write from
an ON-DEVICE script is sub-millisecond, which is what makes a framed channel possible at
all. A WRITE READBACK IS NOT A PHOTON -- the only witness that photons flew is the
Canon's returned frame.

WHAT IT CANNOT TELL YOU
-----------------------
It reads whole-frame JPEGs. It cannot separate "the emitter got brighter" from "the
scanner's own gain changed", which is why the Echo-footprint ROI is reported alongside
the phone ROI in every cell: if a bright phone DIMS a passive object elsewhere on the
glass, that is the scanner's AGC and not the emitter, and this table is where it shows up.
"""
from __future__ import annotations
import json, os, subprocess, sys, time, argparse
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SCANS = os.path.join(REPO, "artifacts", "printer", "scans")
DEV = os.environ.get("TS6300_ADB", "127.0.0.1:18555")
BL = "/sys/class/backlight/panel/brightness"
TORCH = "/sys/class/leds/torch-sec1/brightness"
BL_MAX, TORCH_MAX = 48600, 15
BL_REST = 2648

# ROIs in fractional frame coordinates, measured off the 19:48Z baseline map.
ROI = {
    "phone":  (0.12, 0.47, 0.72, 0.90),   # (y0,y1,x0,x1) the +214 DN footprint
    "echo":   (0.60, 0.85, 0.08, 0.28),   # the bright rectangular bezel, passive
    "empty":  (0.75, 0.98, 0.55, 0.95),   # bare glass: the null ROI, must not move
}


def sh(cmd, timeout=40):
    r = subprocess.run(["adb", "-s", DEV, "shell", "su 0 sh -c " + _q(cmd)],
                       capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stdout.strip(), r.stderr.strip()


def _q(s):
    return "'" + s.replace("'", "'\\''") + "'"


def set_emitters(bl, torch):
    """Set and READ BACK. The readback is a claim about the request, not about photons."""
    rc, out, err = sh(f"echo {bl} > {BL}; echo {torch} > {TORCH}; "
                      f"echo bl=$(cat {BL}) torch=$(cat {TORCH})")
    return {"requested": {"bl": bl, "torch": torch}, "readback": out, "rc": rc,
            "note": "readback proves the write landed in the driver, NOT that light left the device"}


def scan(label, dpi=75, region="0,0,2550,3508"):
    out = os.path.join(SCANS, label + ".jpg")
    env = dict(os.environ, TS6300_ADB=DEV)
    r = subprocess.run([sys.executable, "-I",
                        os.path.join(HERE, "escl_client.py"), "scan",
                        "--dpi", str(dpi), "--color", "RGB24", "--label", label,
                        "--holder", "side1_20261129T194301Z", "--region", region],
                       capture_output=True, text=True, timeout=300, env=env, cwd=REPO)
    meta = {}
    try:
        j = json.loads(r.stdout[r.stdout.index("{"):])
        meta = {"sweep_s": j.get("sweep_s"), "sha256": j.get("sha256"),
                "verdict": j.get("verdict")}
    except Exception as e:
        meta = {"parse_error": str(e), "stderr_tail": r.stderr[-300:]}
    meta["path"] = out
    meta["exists"] = os.path.exists(out)
    return meta


def rois(path):
    a = np.asarray(Image.open(path).convert("L")).astype(float)
    h, w = a.shape
    out = {"shape": [h, w], "frame_mean": round(float(a.mean()), 3)}
    for name, (y0, y1, x0, x1) in ROI.items():
        b = a[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
        out[name] = {"mean": round(float(b.mean()), 3), "sd": round(float(b.std()), 3),
                     "max": float(b.max()), "sat_frac": round(float((b >= 250).mean()), 5)}
    return out


def factorial(outdir):
    cells = [("bl_lo_torch_off", 1, 0), ("bl_hi_torch_off", BL_MAX, 0),
             ("bl_lo_torch_on", 1, TORCH_MAX), ("bl_hi_torch_on", BL_MAX, TORCH_MAX),
             ("bl_lo_torch_off_REPEAT", 1, 0)]   # the isolating return-to-baseline
    rows = []
    for name, bl, t in cells:
        st = set_emitters(bl, t)
        time.sleep(0.8)
        label = "h343_" + name
        m = scan(label)
        r = rois(m["path"]) if m.get("exists") else {"error": "no frame"}
        rows.append({"cell": name, "bl": bl, "torch": t, "emitter": st, "scan": m, "roi": r,
                     "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
        print(f"  {name:26s} bl={bl:<6} torch={t:<3} "
              f"phone={r.get('phone',{}).get('mean','?'):>8} "
              f"echo={r.get('echo',{}).get('mean','?'):>8} "
              f"empty={r.get('empty',{}).get('mean','?'):>8}", flush=True)
    set_emitters(BL_REST, 0)
    res = {"unit": "H343 factorial emitter attribution", "rows": rows,
           "roi_def": ROI, "device": DEV}
    os.makedirs(outdir, exist_ok=True)
    p = os.path.join(outdir, "H343_factorial.json")
    json.dump(res, open(p, "w"), indent=2)
    print("wrote", p)
    return res


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["factorial", "roi"])
    ap.add_argument("--out", default=os.path.join(
        REPO, "artifacts", "sain", "side_lanes", "side1_20261129T194301Z", "raw"))
    ap.add_argument("--frame")
    a = ap.parse_args()
    if a.cmd == "roi":
        print(json.dumps(rois(a.frame), indent=2))
    else:
        factorial(a.out)
