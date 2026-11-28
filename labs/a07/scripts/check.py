#!/usr/bin/env python3
"""A07 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value". This script computes the
same quantity from the formulas of the module, prints simulated vs hand value and the
error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ['diffpair.spice', 'ota5t.spice']

# square-law (ngspice level 1) NMOS used by the netlists
KP, VTH, LAM = 200e-6, 0.5, 0.1


def solve(f, lo, hi):
    """Bisection for f(x) = 0 on [lo, hi]."""
    for _ in range(200):
        mid = 0.5 * (lo + hi)
        if (f(lo) < 0) == (f(mid) < 0):
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def hand(sim):
    exp = {}
    K, iss = KP * 10, 200e-6
    exp["dp_gain"] = (-math.sqrt(K * iss) * 5e3, 0.01, "-gm RD, gm = sqrt(K ISS)")
    exp["dp_vid_off"] = (math.sqrt(2 * iss / K), 0.01, "sqrt(2 ISS / K)")
    # 5T OTA, from the measured bias points
    if "vt" in sim:
        KN, KPP, i = KP * 20, 80e-6 * 10, 50e-6
        vt, vo, vx = sim["vt"], sim["vout_dc"], sim["vx"]
        vovn = 0.9 - vt - VTH
        gm1 = KN * vovn * (1 + LAM * (vo - vt))
        gdsn = LAM * 0.5 * KN * vovn ** 2
        vovp = 1.8 - vx - VTH
        gdsp = LAM * 0.5 * KPP * vovp ** 2
        exp["av_dm"] = (gm1 / (gdsn + gdsp), 0.01, "gm1 (ro2 || ro4), bias measured")
    return exp


def run(ngspice, net):
    out = subprocess.run([ngspice, "-b", str(LAB / "spice" / net)], capture_output=True, text=True, cwd=LAB)
    return {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    a = ap.parse_args()
    sim = {}
    for n in NETS:
        r = run(a.ngspice, n)
        if not r:
            print(f"no RESULT lines from {n}: is ngspice installed?")
            return 2
        sim.update(r)
    exp = hand(sim)
    bad = 0
    print(f"{'check':14s} {'ngspice':>12s} {'hand':>12s} {'error':>8s}  formula")
    for name, (h, tol, text) in exp.items():
        s = sim.get(name)
        if s is None:
            print(f"{name:14s} {'missing':>12s}")
            bad += 1
            continue
        err = abs(s - h) / abs(h)
        ok = err <= tol
        bad += not ok
        print(f"{name:14s} {s:12.5g} {h:12.5g} {100 * err:7.2f}%  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
