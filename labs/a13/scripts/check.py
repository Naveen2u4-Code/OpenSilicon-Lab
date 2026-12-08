#!/usr/bin/env python3
"""A13 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH] [--quick]

Netlists echo "RESULT name value" and "SAMPLE series value". This script puts the operating-point
values into the formulas of the module, takes the DFT of the sampled sine waves, prints simulated
vs hand value and the error, and exits 0 only if every check is inside its tolerance.
"""
import argparse, cmath, math, re, statistics, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ["strongarm.spice", "sampler.spice", "ktc.spice", "sc.spice", "mc_offset.spice"]

K, T = 1.380649e-23, 300.15            # ngspice's default temperature, 27 C
VDD, VT = 1.8, 0.5
COUT, CPQ = 20e-15, 10e-15             # StrongARM: output nodes, p and q
CS, CGD, CGS = 100e-15, 4e-15, 10e-15  # kickback test
KSW, CH, VCM, AMP = 2e-3, 1e-12, 0.6, 0.3      # sampler: kn W/L of the switch, hold capacitor, input
FIN, NFFT, BIN = 9.0625e6, 64, 29
CB, CT, CG = 1e-12, 50e-15, 50e-15     # bootstrap capacitor, top-plate and gate parasitics
AVT, W1, L1 = 5e-3, 8.0, 0.5           # Pelgrom, V um; input pair, um


def tau_latch(s):
    """Regeneration time constant: the growing mode of the half circuit at the metastable point.
    Differential voltages x on the outputs and y on p, q; M1 (in triode) is a conductance gds1 from p to ground.
    M3: gate = other output (-x), source = y, so its drain current is gm3(-x - y) + gds3(x - y)."""
    gm3, gds3, gm5, gds5, g1 = (s["sa_" + k] for k in ("gm3", "gds3", "gm5", "gds5", "gds1"))
    a11 = (gm3 + gm5 - gds3 - gds5) / COUT
    a12 = (gm3 + gds3) / COUT
    a21 = (gds3 - gm3) / CPQ
    a22 = -(gm3 + gds3 + g1) / CPQ
    tr, det = a11 + a22, a11 * a22 - a12 * a21
    return 2 / (tr + math.sqrt(tr * tr - 4 * det))


def vgs_boot(vin):
    """Charge sharing between CB (charged to VDD) and the parasitics, see section 4 of the page."""
    return ((CB + CT) * VDD - (CT + CG) * vin) / (CB + CT + CG)


def dft(x, k):
    n = len(x)
    return abs(sum(v * cmath.exp(-2j * math.pi * k * i / n) for i, v in enumerate(x))) / n * (1 if k == 0 else 2)


def alias(h):
    b = (h * BIN) % NFFT
    return min(b, NFFT - b)


def hd(x, h):
    return 20 * math.log10(dft(x, alias(h)) / dft(x, BIN))


def thd(x):
    return 10 * math.log10(sum(10 ** (hd(x, h) / 10) for h in range(2, 8)))


def hand(s, smp):
    exp = {}
    if "sa_td2" in s:
        s["sa_tau"] = (s["sa_td3"] - s["sa_td2"]) / math.log(10)
        exp["sa_tau"] = (tau_latch(s), 0.06, "growing mode of the latch at the metastable point")
        exp["sa_kick"] = ((CGD * VDD + CGS * s["sa_tail0"]) / (CS + CGD + CGS), 0.03, "(Cgd VDD + Cgs Vtail) / Ctotal")
    if "sw_ron" in s:
        vov = VDD - VCM - VT
        exp["sw_ron"] = (1 / (KSW * vov), 0.005, "1 / (k (VDD - vin - VT))")
        exp["bs_vgs03"] = (vgs_boot(0.3), 0.005, "charge sharing, vin = 0.3 V")
        exp["bs_vgs09"] = (vgs_boot(0.9), 0.005, "charge sharing, vin = 0.9 V")
        exp["bs_ron"] = (1 / (KSW * (vgs_boot(VCM) - VT)), 0.005, "1 / (k (VGS - VT)), VGS by charge sharing")
        s["sw_hd2"], s["sw_hd3"] = hd(smp["nmos"], 2), hd(smp["nmos"], 3)
        s["bs_hd2"] = hd(smp["boot"], 2)
        s["sw_thd"], s["bs_thd"] = thd(smp["nmos"]), thd(smp["boot"])
        wrc, r = 2 * math.pi * FIN * CH / (KSW * vov), AMP / vov
        exp["sw_hd2"] = (20 * math.log10(wrc * r / 2), 0.03, "20 log(w R C A / (2 Vov)), dB")
        exp["sw_hd3"] = (20 * math.log10(wrc * r * r / 4), 0.05, "20 log(w R C (A/Vov)^2 / 4), dB")
    if "ktc_1k_1p" in s:
        exp["ktc_1k_1p"] = (math.sqrt(K * T / 1e-12), 0.005, "sqrt(kT/C), 1 kohm, 1 pF")
        exp["ktc_10k_1p"] = (math.sqrt(K * T / 1e-12), 0.005, "sqrt(kT/C), 10 kohm, 1 pF: the same")
        exp["ktc_1k_4p"] = (math.sqrt(K * T / 4e-12), 0.005, "sqrt(kT/C), 4 pF: half")
    if "sc_req" in s:
        exp["sc_req"] = (1 / (1e-12 * 1e6), 0.005, "1 / (f C)")
        exp["sc_step"] = (0.1 * 1 / 4, 0.01, "vin CS/CF per cycle")
        exp["sc_gain"] = (-4 / (1 + 5 / 100), 0.005, "-(C1/C2) / (1 + (1 + C1/C2)/A)")
    if "1" in smp:
        s["os_pair"], s["os_all"] = statistics.pstdev(smp["1"]), statistics.pstdev(smp["2"])
        exp["os_pair"] = (math.sqrt(2) * AVT / math.sqrt(W1 * L1), 0.10, "sqrt(2) AVT / sqrt(W L), input pair, 300 samples")
    return exp


INFO = [("sa_td0", "decision time, 10 mV input (s)"), ("sa_td1", "decision time, 1 mV (s)"), ("sa_td2", "decision time, 0.1 mV (s)"),
        ("sa_td3", "decision time, 10 uV (s)"), ("sa_kickd", "differential part of the kickback, peak, 10 mV input (V)"),
        ("bs_hd2", "HD2 of the bootstrapped sampler (dB)"), ("sw_thd", "THD of the NMOS sampler (dB)"), ("bs_thd", "THD of the bootstrapped sampler (dB)"),
        ("os_all", "sigma of the offset, input pair and latch mismatched (V)")]


def run(ngspice, net):
    out = subprocess.run([ngspice, "-b", str(LAB / "spice" / net)], capture_output=True, text=True, cwd=LAB).stdout
    res = {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out, re.M)}
    smp = {}
    for m in re.finditer(r"^SAMPLE\s+(\S+)\s+(\S+)\s*$", out, re.M):
        smp.setdefault(m.group(1), []).append(float(m.group(2)))
    return res, smp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    ap.add_argument("--quick", action="store_true", help="skip the Monte Carlo")
    a = ap.parse_args()
    sim, smp = {}, {}
    for n in NETS:
        if a.quick and n == "mc_offset.spice":
            continue
        r, p = run(a.ngspice, n)
        if not r and not p:
            print(f"no RESULT or SAMPLE lines from {n}: is ngspice installed?")
            return 2
        sim.update(r)
        smp.update(p)
    if sim.get("sa_vo0", 0) < 1.7 or sim.get("sa_vo4", 0) > -1.7:
        print("the comparator decides the wrong way")
        return 1
    exp = hand(sim, smp)
    bad = 0
    print(f"{'check':12s} {'ngspice':>12s} {'hand':>12s} {'error':>8s}  formula")
    for name, (h, tol, text) in exp.items():
        v = sim.get(name)
        if v is None:
            print(f"{name:12s} {'missing':>12s}")
            bad += 1
            continue
        err = abs(v - h) / abs(h)
        ok = err <= tol
        bad += not ok
        print(f"{name:12s} {v:12.5g} {h:12.5g} {100 * err:7.2f}%  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass")
    print()
    for name, text in INFO:
        if name in sim:
            print(f"  {name:11s} {sim[name]:12.5g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
