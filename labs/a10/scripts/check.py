#!/usr/bin/env python3
"""A10 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Each netlist's .control block echoes "RESULT name value", including the small-signal
parameters (gm, gds) of the transistors at their operating point. This script puts those
into the hand formulas of the module, prints simulated vs hand value and the error, and
exits 0 only if every check is inside its tolerance.
"""
import argparse, cmath, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ["two_stage.spice", "folded.spice", "telescopic_cmfb.spice", "mc_two_stage.spice"]
AVT = 5e-3 * 1e-6      # Pelgrom coefficient of mc_two_stage.spice: 5 mV um, in V m


def par(*r):
    """Parallel combination of resistances."""
    return 1.0 / sum(1.0 / x for x in r)


def solve(f, lo, hi):
    """Bisection on a log scale for f(x) = 0 on [lo, hi]."""
    for _ in range(200):
        mid = math.sqrt(lo * hi)
        if (f(lo) < 0) == (f(mid) < 0):
            lo = mid
        else:
            hi = mid
    return math.sqrt(lo * hi)


def two_stage_model(s, f, Cc=1e-12, CL=2e-12, Rz=1.77e3):
    """Small-signal model of the two-stage op-amp: node 1 (first-stage output),
    node z (between Rz and Cc) and the output. Returns vout/vin at frequency f."""
    jw = 2j * math.pi * f
    g1 = s["ts_gds2"] + s["ts_gds4"]
    g2 = s["ts_gds6"] + s["ts_gds7"]
    gm1, gm6 = s["ts_gm1"], s["ts_gm6"]
    # nodal equations Y v = i, solved by Cramer's rule (3 x 3)
    Y = [[g1 + 1 / Rz, -1 / Rz, 0],
         [-1 / Rz, 1 / Rz + jw * Cc, -jw * Cc],
         [gm6, -jw * Cc, g2 + jw * (CL + Cc)]]
    i = [-gm1, 0, 0]

    def det(m):
        return (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
                - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
                + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))
    m3 = [row[:2] + [i[k]] for k, row in enumerate(Y)]
    return det(m3) / det(Y)


def hand(s):
    exp = {}
    # ---- part 1: two-stage Miller op-amp
    if "ts_gm1" in s:
        a1 = s["ts_gm1"] / (s["ts_gds2"] + s["ts_gds4"])
        a2 = s["ts_gm6"] / (s["ts_gds6"] + s["ts_gds7"])
        exp["ts_a0db"] = (20 * math.log10(a1 * a2), 0.005, "gm1/(gds2+gds4) . gm6/(gds6+gds7)")
        H = lambda f: two_stage_model(s, f)
        fu = solve(lambda f: abs(H(f)) - 1, 1e5, 1e10)
        exp["ts_fu"] = (fu, 0.02, "|A| = 1 in the small-signal model")
        exp["ts_pm"] = (180 + math.degrees(cmath.phase(H(fu))), 0.02, "180 + angle A(fu), same model")
        exp["ts_sr"] = (s["ts_id5"] / 1e-12, 0.03, "I5 / Cc")
    # ---- part 2: folded cascode
    if "fc_gm1" in s:
        rof = 1 / (s["fc_gds2"] + s["fc_gds4"])          # resistance at the folding node
        ro6, ro8, ro10 = 1 / s["fc_gds6"], 1 / s["fc_gds8"], 1 / s["fc_gds10"]
        rup = ro6 + rof + s["fc_gm6"] * ro6 * rof
        rdn = ro8 + ro10 + s["fc_gm8"] * ro8 * ro10
        gm_eff = s["fc_gm1"] * s["fc_gm6"] * rof / (1 + s["fc_gm6"] * rof)
        exp["fc_a0db"] = (20 * math.log10(gm_eff * par(rup, rdn)), 0.005, "Gm (Rup || Rdn)")
        gbw = gm_eff / (2 * math.pi * 2e-12)
        fnd = (s["fc_gm6"] + s["fc_gds6"] + 1 / rof) / (2 * math.pi * 0.5e-12)
        fu = solve(lambda f: gbw / f / math.sqrt(1 + (f / fnd) ** 2) - 1, 1e5, 1e10)
        exp["fc_fu"] = (fu, 0.02, "GBW = Gm/(2 pi CL), pole gm6/(2 pi Cp)")
        exp["fc_pm"] = (90 - math.degrees(math.atan(fu / fnd)), 0.02, "90 - atan(fu / fnd)")
    # ---- part 3: telescopic with CMFB
    if "tc_gm1" in s:
        ro1, ro3, ro5, ro7 = (1 / s[k] for k in ("tc_gds1", "tc_gds3", "tc_gds5", "tc_gds7"))
        rdn = ro1 + ro3 + s["tc_gm3"] * ro3 * ro1
        rup = ro5 + ro7 + s["tc_gm5"] * ro5 * ro7
        exp["tc_adm"] = (s["tc_gm1"] * par(rup, rdn, 10e6), 0.02, "gm1 (Rup || Rdn || RS)")
        exp["tc_vcm_cmfb"] = (0.9, 0.005, "CMFB holds vcm at VREF")
    # ---- part 4: Monte Carlo offset of the two-stage op-amp, gm values from its operating point
    if "ms_gm1" in s:
        sv = lambda w, l: AVT / math.sqrt(w * l)          # sigma(VTH) of one device
        r = s["ms_gm3"] / s["ms_gm1"]
        first = math.sqrt(2 * sv(4e-6, 1e-6) ** 2 + r * r * 2 * sv(2e-6, 1e-6) ** 2)
        exp["mc_sigma_1"] = (first, 0.10, "first stage only: dVTH12 and (gm3/gm1) dVTH34")
        # second stage: dVTH6 and (gm7/gm6) dVTH7 move node o1; divide by the first-stage gain
        second = math.hypot(sv(20e-6, 1e-6), s["ms_gm7"] / s["ms_gm6"] * sv(40e-6, 1e-6)) / s["ms_a1"]
        exp["mc_sigma_2"] = (second, 0.10, "second stage: (dVTH6, (gm7/gm6) dVTH7) / A1")
    return exp


INFO = [("ts_f3", "two-stage -3 dB frequency (Hz)"), ("ts_id6", "two-stage I6 (A)"),
        ("tc_vgp", "CMFB-chosen PMOS gate voltage (V)"), ("tc_vcm_open", "output CM without CMFB (V)"),
        ("tc_vcm_vdd19", "with CMFB, VDD = 1.9 V (V)"), ("tc_vcm_open_vdd19", "without CMFB, VDD = 1.9 V (V)"),
        ("ms_vsys", "two-stage systematic offset (V)"), ("mc_mean_1", "Monte Carlo mean offset (V)")]


def run(ngspice, net):
    out = subprocess.run([ngspice, "-b", str(LAB / "spice" / net)], capture_output=True, text=True, cwd=LAB)
    res = {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M)}
    # Monte Carlo runs print "SAMPLE <experiment> <value>": save them and reduce to sigma
    samples = {}
    for m in re.finditer(r"^SAMPLE\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M):
        samples.setdefault(m.group(1), []).append(float(m.group(2)))
    for k, v in samples.items():
        (LAB / "data").mkdir(exist_ok=True)
        (LAB / "data" / f"mc_{k}.txt").write_text("\n".join(f"{x:.6e}" for x in v) + "\n")
        mu = sum(v) / len(v)
        res["mc_sigma_" + k] = math.sqrt(sum((x - mu) ** 2 for x in v) / len(v))
        res["mc_mean_" + k] = mu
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
    print()
    for name, text in INFO:
        if name in sim:
            print(f"  {name:18s} {sim[name]:12.5g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
