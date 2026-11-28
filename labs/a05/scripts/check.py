#!/usr/bin/env python3
"""A05 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value". This script computes the
same quantity from the formulas of the module, prints simulated vs hand value and the
error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ['cs_stages.spice', 'gmid.spice']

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
    K, VDD = KP * 10, 1.8
    exp = {}
    ids = lambda vov, vds, lam: 0.5 * K * vov * vov * (1 + lam * vds)
    vov = 0.2
    vds = solve(lambda v: VDD - 5e3 * ids(vov, v, LAM) - v, 0, VDD)
    gm = K * vov * (1 + LAM * vds)
    ro = 1 / (LAM * 0.5 * K * vov * vov)
    exp["cs_vds"] = (vds, 0.002, "VDD - RD ID")
    exp["cs_av"] = (-gm * (5e3 * ro / (5e3 + ro)), 0.01, "-gm (RD || ro)")
    vs = solve(lambda v: 0.5 * K * (0.9 - v - VTH) ** 2 * 1e3 - v, 0, 0.4)
    exp["csd_av"] = (-5e3 / (1 / (K * (0.9 - vs - VTH)) + 1e3), 0.01, "-RD / (1/gm + RS)")
    exp["cg_av"] = (K * 0.2 * 5e3, 0.01, "gm RD")
    vo = solve(lambda v: 0.5 * K * (1.5 - v - VTH) ** 2 * 5e3 - v, 0, 1.0)
    gm4 = K * (1.5 - vo - VTH)
    exp["sf_av"] = (5e3 / (5e3 + 1 / gm4), 0.01, "RS / (RS + 1/gm)")
    if "cas_vx" in sim:
        vx = sim["cas_vx"]
        ro1 = 1 / (LAM * 0.5 * K * 0.2 ** 2)
        vov2 = 1.4 - vx - VTH
        gm6 = K * vov2 * (1 + LAM * (1.5 - vx))
        ro2 = 1 / (LAM * 0.5 * K * vov2 ** 2)
        exp["cas_rout"] = (ro1 + ro2 + gm6 * ro1 * ro2, 0.01, "ro1 + ro2 + gm2 ro1 ro2 (VX measured)")
    for vg in ("0.6", "0.7", "0.9"):
        v = float(vg) - VTH
        exp["gmid_" + vg] = (2 / v, 0.01, "gm/ID = 2 / Vov")
        exp["av0_" + vg] = (2 * (1 + LAM * 0.9) / (LAM * v), 0.01, "gm ro = 2 (1 + lambda VDS) / (lambda Vov)")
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
