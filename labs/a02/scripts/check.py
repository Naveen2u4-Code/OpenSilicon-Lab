#!/usr/bin/env python3
"""A02 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value". This script computes the
same quantity from the formulas of the module, prints simulated vs hand value and the
error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ['rectifier.spice', 'mos_iv.spice']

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
    K = KP * 10                                   # W/L = 10
    vov, vds = 0.2, 1.0
    exp["id_sat"] = (0.5 * K * vov ** 2 * (1 + LAM * vds), 0.002, "(K/2) Vov^2 (1 + lambda VDS)")
    exp["id_triode"] = (K * (vov * 0.1 - 0.1 ** 2 / 2) * (1 + LAM * 0.1), 0.002, "K [Vov VDS - VDS^2/2] (1 + lambda VDS)")
    exp["gm"] = (K * vov * (1 + LAM * vds), 0.002, "K Vov (1 + lambda VDS) = 2 ID / Vov")
    exp["ro"] = (1 / (LAM * 0.5 * K * vov ** 2), 0.002, "1 / (lambda (K/2) Vov^2)")
    exp["vd_decade"] = (0.025852 * math.log(10), 0.002, "VT ln 10 (T = 300 K)")
    exp["vd_1ma"] = (0.025852 * math.log(1e-3 / 1e-14), 0.002, "VT ln(ID / IS)")
    # ripple ~ Vpeak / (RL C f_ripple): an upper bound (the diodes conduct for part of the period)
    if "hw_peak" in sim:
        exp["hw_ripple"] = (sim["hw_peak"] / (1e3 * 100e-6 * 1e3), 0.10, "Vp/(RL C f), Vp measured")
    if "fw_peak" in sim:
        exp["fw_ripple"] = (sim["fw_peak"] / (1e3 * 100e-6 * 2e3), 0.20, "Vp/(2 RL C f), Vp measured")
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
