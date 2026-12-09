#!/usr/bin/env python3
"""A14 lab: run the netlists, the Verilog test bench and the Python models; compare with hand analysis.

  python3 scripts/check.py [--ngspice PATH]

Prints simulated vs hand value and the error for each check, and exits 0 only if all are inside their tolerance.
"""
import argparse, math, re, subprocess, sys, tempfile
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(LAB / "scripts"))
import adc_models

VREF, R = 1.8, 10e3
I0, LAM, RL, VDD = 20e-6, 0.1, 100.0, 1.8       # current-steering DAC
CU, CT, CP = 2e-15, 512e-15, 25.6e-15           # capacitive DAC: unit, total, parasitic


def hand(s):
    s["r2r_dnl"] = (s["r2r_bad128"] - s["r2r_bad127"]) / (VREF / 256) - 1
    e = 0.01                                    # relative error of the MSB leg
    a = LAM * I0 * RL                           # RL divided by the output resistance of one unit
    ceq = lambda cb: 16 * cb / (16 + cb)        # the LSB half seen through the bridge, in units of C
    lsb = 1 / 256
    return {
        "r2r_rout": (R, 0.001, "R, whatever the code (ohm)"),
        "r2r_lsb": (VREF / 256, 0.001, "VREF / 2^8 (V)"),
        "r2r_msb": (VREF / 2, 0.001, "VREF / 2 (V)"),
        "r2r_dnl": (256 * (1 - (1 + e) * 127 / 128) / (2 + e) - 1, 0.005, "DNL at 128, MSB leg 1 % high (LSB)"),
        "st_inl": (128 * (1 + 255 * a) / (1 + 128 * a) - 128, 0.01, "INL at 128 from finite output resistance (LSB)"),
        "cd_w7": (128 * CU / (CT + CP), 0.001, "C7 / (Ctotal + Cp)"),
        "cd_w0": (CU / (CT + CP), 0.001, "C0 / (Ctotal + Cp)"),
        "cd_split": (8 * 16 / ceq(16 / 15), 0.001, "MSB/LSB weight, bridge 16/15 C"),
        "cd_split1": (8 * 16 / ceq(1), 0.001, "MSB/LSB weight, bridge C"),
        "sar_ok": (4, 0, "SAR codes equal to floor(256 vin / VREF)"),
        "rtl_good": (256, 0, "codes right in 8 clocks, Verilog controller"),
        "m_enob": (8, 0.01, "ENOB of an ideal 8-bit ADC"),
        "m_sndr_n": (10 * math.log10(0.499 ** 2 / 2 / (lsb ** 2 / 12 + (lsb / 2) ** 2)), 0.01, "SNDR with 0.5 LSB rms noise (dB)"),
        "m_dnl": (0.02 * math.sqrt(255), 0.06, "sigma of the DNL at 128 = sigma_u sqrt(2^8 - 1) (LSB)"),
        "m_pipe": (8, 0.01, "ENOB, 1.5-bit pipeline with comparator offsets"),
    }


INFO = [("st_fs", "current-steering full scale (V)"), ("st_inlc", "INL with cascoded sources (LSB)"),
        ("m_enob_mis", "ENOB of one SAR ADC with 2 % capacitor mismatch"), ("m_sfdr_mis", "its SFDR (dB)"),
        ("m_pipe1", "ENOB of a 1-bit-per-stage pipeline, same offsets"), ("m_pipeg", "ENOB of the 1.5-bit pipeline, stage gain 1.96")]


def parse(out):
    res = {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out, re.M)}
    smp = {m.group(1): float(m.group(2)) for m in re.finditer(r"^SAMPLE\s+(\S+)\s+(\S+)\s*$", out, re.M)}
    return res, smp


def rtl():
    """None if Icarus Verilog is not installed."""
    with tempfile.TemporaryDirectory() as d:
        vvp = str(Path(d) / "sar.vvp")
        try:
            subprocess.run(["iverilog", "-g2012", "-o", vvp, "rtl/sar_logic.v", "rtl/tb_sar.v"], check=True, cwd=LAB)
            return parse(subprocess.run(["vvp", vvp], capture_output=True, text=True).stdout)[0]
        except FileNotFoundError:
            return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    a = ap.parse_args()
    sim, smp = {}, {}
    for n in ("r2r", "steer", "capdac", "sar"):
        out = subprocess.run([a.ngspice, "-b", f"spice/{n}.spice"], capture_output=True, text=True, cwd=LAB).stdout
        r, p = parse(out)
        if not r and not p:
            print(f"no RESULT or SAMPLE lines from {n}.spice: is ngspice installed?")
            return 2
        sim.update(r)
        smp.update(p)
    sim["sar_ok"] = sum(c == math.floor(256 * float(k[4:]) / VREF) for k, c in smp.items())
    v = rtl()
    if v is None:
        print("iverilog not found: install Icarus Verilog for the rtl_good check")
    else:
        sim.update(v)
    sim.update(adc_models.results())
    exp, bad = hand(sim), 0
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
    for name, text in INFO:
        print(f"  {name:11s} {sim[name]:12.5g}  {text}")
    for k, c in smp.items():
        print(f"  {k[4:]:>6s} V converts to code {c:.0f}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
