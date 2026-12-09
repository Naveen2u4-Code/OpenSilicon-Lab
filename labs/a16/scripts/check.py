#!/usr/bin/env python3
"""A16 lab: run the netlists and the Python models; compare with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Prints simulated vs hand value and the error for each check, and exits 0 only if all are inside their tolerance.
"""
import argparse, cmath, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(LAB / "scripts"))
import pll_models as pm, serdes as sd, spiral as sp

N_ST, CL, VDD, KN = 5, 50e-15, 1.8, 200e-6 * 2      # ring: stages, load, supply, KP W/L of the starving NMOS


def parse(out):
    return {k.group(1): float(k.group(2)) for k in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out, re.M)}


def spice(ngspice, name):
    run = subprocess.run([ngspice, "-b", f"spice/{name}.spice"], capture_output=True, text=True, cwd=LAB)
    res = parse(run.stdout)
    if not res:
        sys.exit(f"no results from {name}.spice: is ngspice installed?")
    return res


def pll_wave():
    """Output frequency in each 100 ns reference period, from the divided phase that pll.spice writes."""
    f = LAB / "pll_phase.txt"
    rows = [line.split() for line in f.read_text().splitlines()]
    f.unlink()
    t, ph = [float(r[0]) for r in rows], [float(r[1]) for r in rows]
    k = round(1 / pm.FREF / (t[1] - t[0]))
    return [(t[i], pm.N * (ph[i] - ph[i - k]) * pm.FREF) for i in range(k, len(t), k)]


def ctle_hand():
    gm, rs, cs, rd, cl = (sd.CTLE[k] for k in ("gm", "rs", "cs", "rd", "cl"))

    def db(f):
        s = 2j * math.pi * f
        return 20 * math.log10(abs(gm * rd * (1 + s * rs * cs) / (1 + gm * rs / 2 + s * rs * cs) / (1 + s * rd * cl)))
    fs = [10 ** (6 + i / 2000) for i in range(10001)]
    g = [db(f) for f in fs]
    i = max(range(len(g)), key=g.__getitem__)
    return math.sqrt(2 * 200e-6 * 20 * 200e-6), db(1e6), g[i] - db(1e6), fs[i]


def channel_loss():
    """Loss at 2.5 GHz from the pulse response itself: its spectrum over that of an undistorted pulse."""
    p, dt, f = sd.pulse(12.0), sd.UI / sd.OS, 1 / (2 * sd.UI)
    got = abs(sum(v * cmath.exp(-2j * math.pi * f * i * dt) for i, v in enumerate(p)))
    ref = abs(sum(cmath.exp(-2j * math.pi * f * i * dt) for i in range(sd.OS)))
    return -20 * math.log10(got / ref)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    a = ap.parse_args()
    sim = {}
    v = spice(a.ngspice, "vco")
    sim["vco_f"] = v["vco_f_1"]
    sim["vco_kvco"] = (v["vco_f_2"] - v["vco_f_1"]) / 0.1
    sim.update({k: x for k, x in v.items() if k.startswith("vco_")})
    sim.update(spice(a.ngspice, "pll"))
    w = pll_wave()
    sim["pll_f"] = sum(f for t, f in w if t > 55e-6) / sum(1 for t, f in w if t > 55e-6)
    after = [f for t, f in w if t > 30e-6]
    sim["pll_os"] = 100 * (max(after) - 168e6) / 8e6
    sim["pll_lock"] = max(t for t, f in w if t < 30e-6 and abs(f - 160e6) > 1.6e6)
    sim.update(spice(a.ngspice, "ctle"))
    (LAB / "ctle_ac.txt").unlink(missing_ok=True)
    sim.update(pm.results())
    sim.update(sd.results())
    sim["ch_loss"] = channel_loss()
    sim.update(sp.results())

    gm, cdc, cpk, cfpk = ctle_hand()
    spiral = sp.Spiral()
    exp = {
        "vco_f": (sim["vco_i10"] / (N_ST * CL * VDD), 0.05, "ring at 1.0 V: f = I / (N CL VDD) (Hz)"),
        "vco_kvco": (KN / 2 * (0.6 ** 2 - 0.5 ** 2) / 0.1 / (N_ST * CL * VDD), 0.10, "its slope from 1.0 to 1.1 V (Hz/V)"),
        "pll_vc": (1 + (168e6 - 107.5e6) / 450e6, 0.005, "PLL in lock at 168 MHz: control voltage (V)"),
        "pll_f": (168e6, 0.001, "output frequency = N fref (Hz)"),
        "pll_os": (sim["pll_os3"], 0.10, "overshoot after the reference step, linear model (%)"),
        "ctle_gm": (gm, 0.005, "gm of the input pair, sqrt(2 KP W/L I) (S)"),
        "ctle_dc": (cdc, 0.01, "CTLE gain at DC, gm RD / (1 + gm RS / 2) (dB)"),
        "ctle_peak": (cpk, 0.01, "peaking above DC gain (dB)"),
        "ctle_fpk": (cfpk, 0.02, "frequency of the peak (Hz)"),
        "prbs7_period": (127, 0, "PRBS7 repeats after 2^7 - 1 bits"),
        "ch_loss": (12.0, 0.01, "channel loss at 2.5 GHz from its pulse response (dB)"),
        "cdr_ppm": (200.0, 0.02, "frequency the CDR learns for data 200 ppm fast (ppm)"),
        "em_rdc": (spiral.rho * sim["em_len"] / (spiral.w * spiral.t), 0.001, "spiral DC resistance, rho l / (w t) (ohm)"),
        "em_ldc": (sp.wheeler(spiral.n, spiral.dout, spiral.din()), 0.08, "spiral L, modified Wheeler formula (H)"),
        "em_ldc2": (sp.current_sheet(spiral.n, spiral.dout, spiral.din()), 0.08, "spiral L, current-sheet formula (H)"),
    }
    sim["em_ldc2"] = sim["em_ldc"]
    bad = 0
    print(f"{'check':12s} {'simulated':>12s} {'hand':>12s} {'error':>8s}  formula")
    for name, (h, tol, text) in exp.items():
        if name not in sim:
            print(f"{name:12s} {'missing':>12s}")
            bad += 1
            continue
        err = abs(sim[name] - h) / abs(h)
        ok = err <= tol
        bad += not ok
        print(f"{name:12s} {sim[name]:12.5g} {h:12.5g} {100 * err:7.2f}%  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass\n")
    info = [("vco_f_0", "ring frequency at 0.9 V (Hz)"), ("vco_f_4", "at 1.3 V (Hz)"),
            ("pll_lock", "PLL within 1 % of 160 MHz from (s)"), ("pll_os2", "overshoot, second-order formula (%)"),
            ("pll_fc", "loop bandwidth (Hz)"), ("pll_pm", "phase margin (degrees)"),
            ("eye_raw", "worst-case eye / main cursor, no equaliser"), ("eye_ctle", "the same with the CTLE"),
            ("eyew_raw", "PRBS7 eye width, no equaliser (UI)"), ("eyew_ctle", "with the CTLE (UI)"),
            ("cdr_rms", "CDR phase error (UI rms)"), ("em_l2g4", "spiral L at 2.4 GHz (H)"),
            ("em_r2g4", "spiral R at 2.4 GHz (ohm)"), ("em_q2g4", "Q at 2.4 GHz, metal loss only"), ("em_q5g", "Q at 5 GHz")]
    for name, text in info:
        if name in sim:
            print(f"  {name:10s} {sim[name]:10.4g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
