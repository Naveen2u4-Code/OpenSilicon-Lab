#!/usr/bin/env python3
"""A01 lab: run every netlist in ngspice and check it against hand analysis.

For each netlist in spice/ this script
  1. runs `ngspice -b` on it inside build/ (so wrdata files land there),
  2. collects the "RESULT name value" lines the .control blocks echo,
  3. computes the same quantity from the textbook formula,
  4. prints simulated vs hand value and the error, and
  5. exits 0 only if every check is inside its tolerance.

  python3 scripts/check.py            # run and check everything
  python3 scripts/check.py --plot     # also draw Bode plots to build/*.png (needs matplotlib)
  python3 scripts/check.py --selftest # check the formulas and parser, no ngspice needed
"""
import argparse
import math
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
SPICE = LAB / "spice"
BUILD = LAB / "build"
NETLISTS = ["rc.spice", "rl.spice", "rlc.spice", "dcnet.spice"]

# ------------------------------------------------------------------ hand analysis
# Component values: keep in step with the netlists.
RC_R, RC_C = 1e3, 1e-9
RL_R, RL_L = 100.0, 1e-3
RLC_L, RLC_C = 1e-3, 10e-9
RLC_RS = [63.25, 200.0, 632.5, 2000.0]
DC = dict(V1=10.0, I1=1e-3, R1=2e3, R2=3e3, R3=1e3, RL=2.2e3)


def second_order_step(zeta, wn, t):
    """Unit-step response of wn^2 / (s^2 + 2 zeta wn s + wn^2)."""
    if zeta < 1:
        wd = wn * math.sqrt(1 - zeta * zeta)
        return 1 - math.exp(-zeta * wn * t) * (math.cos(wd * t) + zeta / math.sqrt(1 - zeta * zeta) * math.sin(wd * t))
    if zeta == 1:
        return 1 - (1 + wn * t) * math.exp(-wn * t)
    r = math.sqrt(zeta * zeta - 1)
    p1, p2 = wn * (zeta - r), wn * (zeta + r)          # both poles at -p1, -p2
    return 1 - (p2 * math.exp(-p1 * t) - p1 * math.exp(-p2 * t)) / (p2 - p1)


def settling_time(zeta, wn, band=0.02, n=200000):
    """Last time the step response is outside 1 +/- band (found by dense sampling)."""
    tmax = 12 / (min(zeta, 1) * wn) if zeta < 1 else 12 * zeta / wn
    last = 0.0
    for i in range(n + 1):
        t = tmax * i / n
        if abs(second_order_step(zeta, wn, t) - 1) > band:
            last = t
    return last


def expected():
    """Return {name: (hand value, tolerance, kind, formula text)}.
    kind 'rel' = relative tolerance, 'abs' = absolute tolerance."""
    e = {}
    tau = RC_R * RC_C
    fc = 1 / (2 * math.pi * tau)
    e["rc_tau"] = (tau, 0.01, "rel", "tau = RC")
    e["rc_trise"] = (math.log(9) * tau, 0.01, "rel", "t10-90 = ln(9) tau = 2.197 tau")
    e["rc_v5tau"] = (1 - math.exp(-5), 0.001, "rel", "v(5 tau) = 1 - e^-5")
    e["rc_f3db"] = (fc, 0.01, "rel", "f3dB = 1/(2 pi RC)")
    e["rc_ph_fc"] = (-45.0, 0.2, "abs", "phase at fc = -45 deg")
    e["rc_g_10fc"] = (-10 * math.log10(1 + 100), 0.05, "abs", "|H(10 fc)| = -10 log10(101) dB")

    tl = RL_L / RL_R
    e["rl_tau"] = (tl, 0.01, "rel", "tau = L/R")
    e["rl_i5tau"] = (1 / RL_R * (1 - math.exp(-5)), 0.01, "rel", "i(5 tau) = (V/R)(1 - e^-5)")
    e["rl_vL_0"] = (math.exp(-0.1e-6 / tl), 0.01, "rel", "vL(0+) = V e^(-t/tau) at t = 0.1 us")
    e["rl_vL_tau"] = (math.exp(-1), 0.01, "rel", "vL(tau) = V/e")
    e["rl_f3db"] = (RL_R / (2 * math.pi * RL_L), 0.01, "rel", "f3dB = R/(2 pi L)")
    e["rl_f3db_hp"] = (RL_R / (2 * math.pi * RL_L), 0.01, "rel", "high-pass corner, same frequency")

    wn = 1 / math.sqrt(RLC_L * RLC_C)
    for k, r in enumerate(RLC_RS):
        z = r / 2 * math.sqrt(RLC_C / RLC_L)
        tag = f" (zeta={z:.3g})"
        e[f"rlc_R{k}"] = (r, 1e-9, "rel", "R value" + tag)
        if z < 1:
            os_ = 100 * math.exp(-math.pi * z / math.sqrt(1 - z * z))
            e[f"rlc_os{k}"] = (os_, 0.01, "rel", "OS = exp(-pi zeta/sqrt(1-zeta^2))" + tag)
            e[f"rlc_tpk{k}"] = (math.pi / (wn * math.sqrt(1 - z * z)), 0.01, "rel", "tp = pi/wd" + tag)
        else:
            e[f"rlc_os{k}"] = (0.0, 0.05, "abs", "no overshoot for zeta >= 1" + tag)
        e[f"rlc_ts{k}"] = (settling_time(z, wn), 0.01, "rel", "2% settling, exact step response" + tag)
        if z < 1 / math.sqrt(2):
            mr = 1 / (2 * z * math.sqrt(1 - z * z))
            e[f"rlc_mpkdb{k}"] = (20 * math.log10(mr), 0.05, "abs", "Mr = 1/(2 zeta sqrt(1-zeta^2))" + tag)
        else:
            e[f"rlc_mpkdb{k}"] = (0.0, 0.1, "abs", "no resonant peak for zeta >= 0.707" + tag)
    r0 = RLC_RS[0]
    e["rlc_bp_f0"] = (wn / (2 * math.pi), 0.01, "rel", "f0 = 1/(2 pi sqrt(LC))")
    e["rlc_bp_bw"] = (r0 / (2 * math.pi * RLC_L), 0.01, "rel", "BW = R/(2 pi L)")
    e["rlc_bp_q"] = (math.sqrt(RLC_L / RLC_C) / r0, 0.01, "rel", "Q = (1/R) sqrt(L/C)")

    d = DC
    r12 = d["R1"] * d["R2"] / (d["R1"] + d["R2"])
    vth = d["V1"] * d["R2"] / (d["R1"] + d["R2"]) + d["I1"] * r12
    rth = d["R3"] + r12
    vout = vth * d["RL"] / (rth + d["RL"])
    va = vout + vout / d["RL"] * d["R3"]
    e["dc_va"] = (va, 0.001, "rel", "va = vout + i_L R3")
    e["dc_vout"] = (vout, 0.001, "rel", "vout = Vth RL/(Rth+RL)")
    e["dc_kcl_a"] = (0.0, 1e-12, "abs", "KCL at node a: sum of currents = 0")
    e["dc_kvl"] = (0.0, 1e-9, "abs", "KVL round V1-R1-R2: sum of voltages = 0")
    k_v1 = d["R2"] / (d["R1"] + d["R2"]) * d["RL"] / (rth + d["RL"])
    k_i1 = r12 * d["RL"] / (rth + d["RL"])
    e["sp_vout_V1only"] = (d["V1"] * k_v1, 0.001, "rel", "V1 alone (I1 open)")
    e["sp_vout_I1only"] = (d["I1"] * k_i1, 0.001, "rel", "I1 alone (V1 shorted)")
    e["sp_vout_sum"] = (vout, 0.001, "rel", "sum = full answer")
    e["th_vth"] = (vth, 0.001, "rel", "Vth = V1 R2/(R1+R2) + I1 (R1||R2)")
    e["th_isc"] = (vth / rth, 0.001, "rel", "In = Vth/Rth")
    e["th_rth"] = (rth, 0.001, "rel", "Rth = Voc/Isc")
    e["th_rth_tf"] = (rth, 0.001, "rel", "Rth = R3 + R1||R2 (sources zeroed)")
    e["mp_pmax"] = (vth ** 2 / (4 * rth), 0.001, "rel", "Pmax = Vth^2/(4 Rth)")
    e["mp_rlopt"] = (rth, 0.01, "rel", "RL(opt) = Rth")
    return e


# ------------------------------------------------------------------ running and parsing
RESULT_RE = re.compile(r"^RESULT\s+(\w+)\s+(\S+)\s*$", re.M)


def parse(text):
    """Return ({name: float}, [names whose value is missing or not a number])."""
    vals, bad = {}, []
    for line in text.splitlines():
        parts = line.split()
        if not parts or parts[0] != "RESULT":
            continue
        if len(parts) < 3:
            bad.append(parts[1] if len(parts) > 1 else "?")
            continue
        try:
            vals[parts[1]] = float(parts[2])
        except ValueError:
            bad.append(parts[1])
    return vals, bad


def run(ngspice, net):
    BUILD.mkdir(exist_ok=True)
    proc = subprocess.run([ngspice, "-b", str(SPICE / net)], cwd=BUILD, capture_output=True, text=True, timeout=300)
    out = proc.stdout + proc.stderr
    (BUILD / net.replace(".spice", ".log")).write_text(out)
    return out


def compare(vals, exp):
    rows, fails = [], 0
    for name, (hand, tol, kind, text) in exp.items():
        sim = vals.get(name)
        if sim is None:
            rows.append((name, "missing", f"{hand:.6g}", "", "FAIL", text))
            fails += 1
            continue
        if kind == "rel":
            err = abs(sim - hand) / abs(hand)
            errs, ok = f"{100 * err:.3f} %", err <= tol
        else:
            err = abs(sim - hand)
            errs, ok = f"{err:.3g} abs", err <= tol
        fails += not ok
        rows.append((name, f"{sim:.6g}", f"{hand:.6g}", errs, "PASS" if ok else "FAIL", text))
    return rows, fails


def table(rows):
    head = ("check", "ngspice", "hand", "error", "", "formula")
    w = [max(len(str(r[i])) for r in rows + [head]) for i in range(5)]
    print("  ".join(h.ljust(w[i]) if i < 5 else h for i, h in enumerate(head)))
    print("  ".join("-" * x for x in w) + "  " + "-" * 20)
    for r in rows:
        print("  ".join(str(r[i]).ljust(w[i]) for i in range(5)) + "  " + r[5])


# ------------------------------------------------------------------ plots
def bode_plots():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    def load(path):
        cols = [line.split() for line in path.read_text().splitlines() if line.strip()]
        return [float(c[0]) for c in cols], [float(c[1]) for c in cols], [float(c[3]) for c in cols]

    f, g, ph = load(BUILD / "rc_ac.txt")
    fc = 1 / (2 * math.pi * RC_R * RC_C)
    asym = [0 if x < fc else -20 * math.log10(x / fc) for x in f]
    fig, (a1, a2) = plt.subplots(2, 1, sharex=True, figsize=(7, 6))
    a1.semilogx(f, g, label="ngspice")
    a1.semilogx(f, asym, "--", label="asymptotes")
    a1.axvline(fc, color="grey", lw=0.8)
    a1.set_ylabel("|H| (dB)"); a1.legend(); a1.grid(True, which="both", alpha=0.3)
    a2.semilogx(f, ph)
    a2.set_ylabel("phase (deg)"); a2.set_xlabel("frequency (Hz)"); a2.grid(True, which="both", alpha=0.3)
    fig.suptitle(f"RC low-pass, fc = {fc / 1e3:.2f} kHz")
    fig.savefig(BUILD / "rc_bode.png", dpi=120)

    f, lp, bp = load(BUILD / "rlc_ac.txt")
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.semilogx(f, lp, label="across C (low-pass)")
    ax.semilogx(f, bp, label="across R (band-pass)")
    ax.set_xlabel("frequency (Hz)"); ax.set_ylabel("dB"); ax.grid(True, which="both", alpha=0.3); ax.legend()
    ax.set_title("Series RLC, zeta = 0.1")
    fig.savefig(BUILD / "rlc_bode.png", dpi=120)
    print("plots: build/rc_bode.png build/rlc_bode.png")


# ------------------------------------------------------------------ main
def selftest():
    e = expected()
    assert abs(e["rc_f3db"][0] - 159154.94) < 0.1
    assert abs(e["rlc_os0"][0] - 72.92) < 0.01 and abs(e["rlc_os1"][0] - 35.09) < 0.01
    assert abs(e["th_vth"][0] - 7.2) < 1e-9 and abs(e["th_rth"][0] - 2200) < 1e-9
    assert abs(e["mp_pmax"][0] - 7.2 ** 2 / 8800) < 1e-12
    assert abs(e["rlc_ts2"][0] - 18.45e-6) < 0.05e-6, e["rlc_ts2"]
    vals, bad = parse("noise\nRESULT rc_tau 1.00044E-06\nRESULT rl_vL_0\nRESULT x 1e3\n")
    assert vals == {"rc_tau": 1.00044e-06, "x": 1000.0} and bad == ["rl_vL_0"], (vals, bad)
    rows, fails = compare({"rc_tau": 1.2e-6}, {"rc_tau": e["rc_tau"]})
    assert fails == 1 and rows[0][4] == "FAIL"
    print("selftest: formulas, parser and comparison OK")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ngspice", default=shutil.which("ngspice") or "ngspice")
    ap.add_argument("--plot", action="store_true", help="write Bode plots to build/ (matplotlib)")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args(argv)
    if a.selftest:
        return selftest()
    if not shutil.which(a.ngspice):
        sys.exit(f"ngspice not found ('{a.ngspice}'). Install it or pass --ngspice /path/to/ngspice.")

    vals, bad = {}, []
    for net in NETLISTS:
        v, b = parse(run(a.ngspice, net))
        vals.update(v)
        bad += b
    rows, fails = compare(vals, expected())
    table(rows)
    for name in bad:
        print(f"  no value for {name}: look for 'Error' in build/*.log")
    print(f"\n{len(rows) - fails}/{len(rows)} checks passed")
    if a.plot:
        bode_plots()
    return 0 if fails == 0 and not bad else 1


if __name__ == "__main__":
    sys.exit(main())
