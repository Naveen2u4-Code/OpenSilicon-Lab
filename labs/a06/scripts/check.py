#!/usr/bin/env python3
"""A06 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value". This script computes the
same quantity from the formulas of the module, prints simulated vs hand value and the
error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ['mirror.spice']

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
    K1 = KP * 10                                   # M1 W/L = 10, M2 = 2 x M1
    exp = {}
    vgs = solve(lambda v: 0.5 * K1 * (v - VTH) ** 2 * (1 + LAM * v) - 50e-6, VTH, 1.5)
    exp["vgs1"] = (vgs, 0.002, "IREF = (K/2) Vov^2 (1 + lambda VGS)")
    exp["iout_1v"] = (2 * 50e-6 * (1 + LAM * 1.0) / (1 + LAM * vgs), 0.002, "2 IREF (1 + lambda VOUT)/(1 + lambda VGS)")
    vov = vgs - VTH
    exp["rout_simple"] = (1 / (LAM * 0.5 * 2 * K1 * vov ** 2), 0.002, "ro2 = 1/(lambda (K2/2) Vov^2)")
    if "casc_vx" in sim:
        vx, vc = sim["casc_vx"], sim["casc_vc"]
        ro2 = 1 / (LAM * 0.5 * 2 * K1 * vov ** 2)
        vov4 = vc - vx - VTH
        gm4 = 2 * K1 * vov4 * (1 + LAM * (1.5 - vx))
        ro4 = 1 / (LAM * 0.5 * 2 * K1 * vov4 ** 2)
        exp["rout_cascode"] = (ro2 + ro4 + gm4 * ro2 * ro4, 0.02, "ro2 + ro4 + gm4 ro2 ro4 (bias measured)")
        exp["casc_iout"] = (100e-6, 0.01, "2 IREF: the cascode holds VDS2 = VDS1")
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
