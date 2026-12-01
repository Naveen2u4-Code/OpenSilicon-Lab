#!/usr/bin/env python3
"""A11 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value". This script computes the
same quantity from the formulas of the module, prints simulated vs hand value and the
error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ["ptat_ctat.spice", "bandgap.spice"]

K_B, Q = 1.380649e-23, 1.602176634e-19
TNOM = 300.15
# junction model of the netlists (one unit)
IS, EG, XTI = 1e-17, 1.11, 3.0
# bandgap core
R1, R2, N = 5.38e3, 44.7e3, 8
KPN, KPP, VTH, WLN, WLP = 200e-6, 80e-6, 0.5, 18 / 4, 16 / 4


def vt(T):
    return K_B * T / Q


def vbe(T, I, area=1.0):
    """Diode voltage: IS(T) = IS (T/Tnom)^XTI exp((T/Tnom - 1) EG / VT)."""
    ist = area * IS * (T / TNOM) ** XTI * math.exp((T / TNOM - 1) * EG / vt(T))
    return vt(T) * math.log(I / ist)


def iptat(T):
    return vt(T) * math.log(N) / R1


def vref(T):
    return vbe(T, iptat(T)) + R2 * iptat(T)


def solve(f, lo, hi):
    for _ in range(200):
        mid = 0.5 * (lo + hi)
        if (f(lo) < 0) == (f(mid) < 0):
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def hand(sim):
    exp = {}
    I0 = 10e-6
    for c in (-40, 27, 125):
        T = c + 273.15
        tag = "m40" if c < 0 else str(c)
        exp[f"pc_vbe_{tag}"] = (vbe(T, I0), 0.001, "VT ln(I / IS(T))")
    for c in (-40, 27, 125):
        T = c + 273.15
        tag = "m40" if c < 0 else str(c)
        exp[f"pc_dvbe_{tag}"] = (vt(T) * math.log(8), 0.001, "VT ln 8")
    exp["pc_s_ctat"] = ((vbe(TNOM, I0) - XTI * vt(TNOM) - EG) / TNOM, 0.01, "(VBE - 3 VT - EG/q) / T")
    exp["pc_s_ptat"] = (K_B / Q * math.log(8), 0.01, "(k/q) ln 8")
    # bandgap
    exp["bg_i2"] = (iptat(TNOM), 0.005, "VT ln 8 / R1")
    for c in (-40, 27, 125):
        T = c + 273.15
        tag = "m40" if c < 0 else str(c)
        exp[f"bg_v_{tag}"] = (vref(T), 0.002, "VBE + (R2/R1) VT ln 8")
    tpk = solve(lambda T: vref(T + 0.01) - vref(T - 0.01), 200, 450)
    exp["bg_tpk"] = (tpk - 273.15, ("abs", 2.0), "dVREF/dT = 0 (degrees C, within 2 C)")
    vs = [vref(c + 273.15) for c in range(-40, 126)]
    exp["bg_ppm"] = ((max(vs) - min(vs)) / vref(TNOM) / 165 * 1e6, 0.1, "box method on the hand VREF(T)")
    exp["bg_su_on"] = (vref(TNOM), 0.002, "with start-up: VREF")
    exp["bg_su_off"] = (0.0, ("abs", 0.01), "without start-up: stuck at zero current")
    i = iptat(TNOM)
    vgs1 = VTH + math.sqrt(2 * i / (KPN * WLN))
    vov3 = math.sqrt(2 * i / (KPP * WLP))
    exp["bg_vddmin"] = (vgs1 + vbe(TNOM, i) + vov3, 0.02, "VGS1 + VBE1 + Vov3")
    return exp


INFO = [("bl_v_m40", "lambda = 0.025: VREF at -40 C (V)"), ("bl_v_27", "lambda = 0.025: VREF at 27 C (V)"),
        ("bl_v_125", "lambda = 0.025: VREF at 125 C (V)"), ("bl_ppm", "lambda = 0.025: drift (ppm/C)"),
        ("bl_i2", "lambda = 0.025: PTAT current (A)"), ("bl_line", "lambda = 0.025: line regulation (V/V)"),
        ("bl_psrr_dc", "lambda = 0.025: PSRR at 10 Hz (dB)"), ("bl_psrr_1m", "lambda = 0.025: PSRR at 1 MHz (dB)")]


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
    print(f"{'check':14s} {'ngspice':>12s} {'hand':>12s} {'error':>9s}  formula")
    for name, (h, tol, text) in exp.items():
        s = sim.get(name)
        if s is None:
            print(f"{name:14s} {'missing':>12s}")
            bad += 1
            continue
        if isinstance(tol, tuple):          # absolute tolerance
            err, ok, shown = abs(s - h), abs(s - h) <= tol[1], f"{abs(s - h):8.3g} "
        else:
            err = abs(s - h) / abs(h)
            ok, shown = err <= tol, f"{100 * err:8.2f}%"
        bad += not ok
        print(f"{name:14s} {s:12.5g} {h:12.5g} {shown}  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass")
    print()
    for name, text in INFO:
        if name in sim:
            print(f"  {name:12s} {sim[name]:12.5g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
