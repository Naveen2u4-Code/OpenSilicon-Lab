#!/usr/bin/env python3
"""A12 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value", including the small-signal
parameters of the LDO's transistors. This script puts them into the formulas of the module,
prints simulated vs hand value and the error, and exits 0 only if every check is inside
its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ["ldo.spice", "buck.spice"]

# LDO
VREF, BETA, RDIV, CL, CO, CG = 0.6, 0.5, 200e3, 1e-6, 0.1e-12, 10e-12
# buck
VIN, D, F, L, C, RL, RON = 3.3, 0.4, 1e6, 2.2e-6, 10e-6, 1.32, 0.05


def solve(f, lo, hi):
    """Bisection on a log scale for f(x) = 0."""
    for _ in range(200):
        mid = math.sqrt(lo * hi)
        if (f(lo) < 0) == (f(mid) < 0):
            lo = mid
        else:
            hi = mid
    return math.sqrt(lo * hi)


def loop(s, gmp, gdsp, gmf):
    """LDO loop gain T(f): OTA (A1, pole at its output), follower (pole at the pass gate),
    pass device into the output node (Ro, CL), divider beta."""
    g1 = s["ldo_gds2"] + s["ldo_gds4"]
    a1 = s["ldo_gm1"] / g1
    ro = 1 / (gdsp + 1 / RDIV)
    t0 = a1 * gmp * ro * BETA
    p_ota = g1 / (2 * math.pi * CO)
    p_gate = (gmf + s["ldo_gdsb"]) / (2 * math.pi * CG)
    p_out = 1 / (2 * math.pi * ro * CL)

    def T(f):
        return t0 / ((1 + 1j * f / p_out) * (1 + 1j * f / p_ota) * (1 + 1j * f / p_gate))
    return t0, ro, T


def hand(s):
    exp = {}
    if "ldo_gm1" in s:
        exp["ldo_vout_10m"] = (VREF / BETA, 0.005, "VREF (1 + R1/R2), 10 mA")
        exp["ldo_vout_01m"] = (VREF / BETA, 0.005, "VREF (1 + R1/R2), 0.1 mA")
        t0, ro, T = loop(s, s["ldo_gmp"], s["ldo_gdsp"], s["ldo_gmf"])
        exp["ldo_t0db"] = (20 * math.log10(t0), 0.005, "A1 . gmp Ro . beta")
        fu = solve(lambda f: abs(T(f)) - 1, 1, 1e9)
        exp["ldo_fu_10m"] = (fu, 0.03, "|T| = 1, poles: output, OTA, gate (10 mA)")
        pm = 180 - sum(math.degrees(math.atan(fu / p)) for p in poles(s, s["ldo_gmp"], s["ldo_gdsp"], s["ldo_gmf"]))
        exp["ldo_pm_10m"] = (pm, 0.03, "180 - sum of atan(fu/p)")
        exp["ldo_zout"] = (ro / (1 + t0), 0.03, "Ro / (1 + T0)")
        t0l, rol, Tl = loop(s, s["ldo_gmp_l"], s["ldo_gdsp_l"], s["ldo_gmf_l"])
        ful = solve(lambda f: abs(Tl(f)) - 1, 1, 1e9)
        exp["ldo_fu_01m"] = (ful, 0.03, "|T| = 1 (0.1 mA): output pole drops")
        exp["ldo_pm_01m"] = (180 - sum(math.degrees(math.atan(ful / p)) for p in poles(s, s["ldo_gmp_l"], s["ldo_gdsp_l"], s["ldo_gmf_l"])), 0.03, "180 - sum of atan(fu/p)")
    if "bk_vout" in s:
        vo = D * VIN * RL / (RL + RON)
        io = vo / RL
        dil = (VIN - io * RON - vo) * D / (L * F)
        exp["bk_vout"] = (vo, 0.005, "D VIN RL/(RL + RON)")
        exp["bk_dil"] = (dil, 0.02, "(VIN - I RON - VOUT) D / (L f)")
        exp["bk_dv"] = (dil / (8 * C * F), 0.03, "dIL / (8 C f)")
        irms2 = io ** 2 + dil ** 2 / 12
        exp["bk_eff"] = (io ** 2 * RL / (io ** 2 * RL + irms2 * RON), 0.005, "Pout / (Pout + Irms^2 RON)")
    return exp


def poles(s, gmp, gdsp, gmf):
    g1 = s["ldo_gds2"] + s["ldo_gds4"]
    ro = 1 / (gdsp + 1 / RDIV)
    return (1 / (2 * math.pi * ro * CL), g1 / (2 * math.pi * CO), (gmf + s["ldo_gdsb"]) / (2 * math.pi * CG))


INFO = [("ldo_loadreg", "load regulation 0.1 -> 10 mA (V/A, i.e. ohm)"), ("ldo_under", "undershoot for a 0.1 -> 10 mA step in 100 ns (V)"),
        ("ldo_dropout", "dropout at 10 mA: VIN - VOUT when VOUT is 1 % low (V)"),
        ("ldo_psrr_100", "PSRR at 100 Hz (dB)"), ("ldo_psrr_1m", "PSRR at 1 MHz (dB)"), ("ldo_vg", "pass-device gate at 10 mA (V)")]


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
    print()
    for name, text in INFO:
        if name in sim:
            print(f"  {name:13s} {sim[name]:12.5g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
