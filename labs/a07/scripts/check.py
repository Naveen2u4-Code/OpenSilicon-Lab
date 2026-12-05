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
NETS = ['diffpair.spice', 'ota5t.spice', 'mc_offset.spice']

# mismatch: Pelgrom coefficient used by spice/mc_offset.spice
AVT = 5e-3 * 1e-6      # 5 mV um, in V m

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
    # Monte Carlo offset of the 5T OTA (unity-gain buffer), Pelgrom mismatch
    #   sigma(dVTH) of a pair = sqrt(2) AVT / sqrt(W L)
    #   sigma(VOS)^2 = sigma(dVTH,12)^2 + (gm3/gm1)^2 sigma(dVTH,34)^2
    pair = lambda w, l: math.sqrt(2) * AVT / math.sqrt(w * l)
    i_half = 50e-6
    gm1 = math.sqrt(2 * KP * 20 * i_half)
    gm3 = math.sqrt(2 * 80e-6 * 10 * i_half)
    r = gm3 / gm1
    hand_sig = {
        "1": math.hypot(pair(20e-6, 1e-6), r * pair(10e-6, 1e-6)),
        "2": pair(20e-6, 1e-6),
        "3": math.hypot(pair(80e-6, 1e-6), r * pair(40e-6, 1e-6)),
    }
    text = {"1": "input pair and mirror, Pelgrom", "2": "input pair only: sqrt(2) AVT / sqrt(WL)",
            "3": "4x area: half of run 1"}
    for k, h in hand_sig.items():
        exp["mc_sigma_" + k] = (h, 0.10, text[k])
    return exp


def run(ngspice, net):
    out = subprocess.run([ngspice, "-b", str(LAB / "spice" / net)], capture_output=True, text=True, cwd=LAB)
    res = {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M)}
    # Monte Carlo runs print "SAMPLE <experiment> <value>": keep them, save them, and
    # reduce each experiment to its mean and standard deviation
    samples = {}
    for m in re.finditer(r"^SAMPLE\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M):
        samples.setdefault(m.group(1), []).append(float(m.group(2)))
    for k, v in samples.items():
        (LAB / "data").mkdir(exist_ok=True)
        (LAB / "data" / f"mc_{k}.txt").write_text("\n".join(f"{x:.6e}" for x in v) + "\n")
        mu = sum(v) / len(v)
        res["mc_sigma_" + k] = math.sqrt(sum((x - mu) ** 2 for x in v) / len(v))
        res["mc_mean_" + k] = mu
        res["mc_n_" + k] = len(v)
    return res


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
