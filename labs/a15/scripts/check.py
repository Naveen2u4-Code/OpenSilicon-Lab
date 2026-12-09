#!/usr/bin/env python3
"""A15 lab: run the netlists, the Verilog test bench and the Python models; compare with hand analysis.

  python3 scripts/check.py [--ngspice PATH] [--quick]

Prints simulated vs hand value and the error for each check, and exits 0 only if all are inside their tolerance.
"""
import argparse, math, re, subprocess, sys, tempfile
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(LAB / "scripts"))
import sdm_models as m

NBITS, SKIP = 8192, 100          # record of sdm2.spice; the first clocks are start-up


def hand(quick):
    sinc = math.sin(math.pi * 64 / 128) / (64 * math.sin(math.pi / 128))
    exp = {"d1_mean": (0.3, 0.01, "average of the 1-bit stream = DC input (V)")}
    if not quick:
        exp["d2_amp"] = (0.5, 0.01, "signal in the bit stream = input amplitude (V)")
        exp["d2_sndr"] = (m.sndr(m.mod2(m.sine(0.5, NBITS)), 64), 0.05, "SNDR at OSR 64, from the difference equations (dB)")
    exp.update({
        "cic_dc": (64 ** 3, 0, "Verilog sinc^3 filter, all ones: R^3"),
        "cic_mean": (0.3, 0.005, "bits of a first-order modulator through it"),
        "m_cic": (60 * math.log10(sinc), 0.001, "sinc^3 gain at fs/128 (dB)"),
        "m_os": (10 * math.log10(16), 0.05, "plain oversampling by 16: 3 dB per octave (dB)"),
        "m_slope1": (30 * math.log10(2), 0.06, "first order: SNR per octave of OSR (dB)"),
        "m_slope2": (50 * math.log10(2), 0.06, "second order: SNR per octave of OSR (dB)"),
        "m_lin1": (m.ideal_snr(16, 64, 1, 0.7), 0.03, "SNR, first order, 16 levels, OSR 64 (dB)"),
        "m_lin2": (m.ideal_snr(16, 64, 2, 0.7), 0.03, "SNR, second order, 16 levels, OSR 64 (dB)"),
        "m_dead": ((1 - 0.98) / (1 + 0.98), 0.03, "dead zone (1-p)/(1+p), op-amp gain 50"),
    })
    return exp


INFO = [("d2_x1", "largest output of the first integrator (V)"), ("d2_x2", "of the second (V)"),
        ("m_b1", "SNDR, first order, 1 bit, OSR 64, 0.5 V sine (dB)"), ("m_b2", "SNDR, second order, 1 bit, OSR 64 (dB)"),
        ("m_b2_32", "the same, OSR 32 (dB)"), ("m_dec", "SNDR after the sinc^3 filter, OSR 64 (dB)"),
        ("m_gain", "both integrator gains 10 % high (dB)"), ("m_leak", "op-amp gain 1000 (dB)"), ("m_leak50", "op-amp gain 50 (dB)")]


def parse(out):
    return {k.group(1): float(k.group(2)) for k in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out, re.M)}


def spice(ngspice, name):
    """RESULT values and the bit stream, which the netlist writes to a file."""
    f = LAB / f"{name}_bits.txt"
    f.unlink(missing_ok=True)
    res = parse(subprocess.run([ngspice, "-b", f"spice/{name}.spice"], capture_output=True, text=True, cwd=LAB).stdout)
    if not f.exists():
        sys.exit(f"no bits from {name}.spice: is ngspice installed?")
    bits = [1.0 if float(line.split()[1]) > 0 else -1.0 for line in f.read_text().splitlines()]
    f.unlink()
    return res, bits


def rtl():
    """None if Icarus Verilog is not installed."""
    with tempfile.TemporaryDirectory() as d:
        vvp = str(Path(d) / "cic.vvp")
        try:
            subprocess.run(["iverilog", "-g2012", "-o", vvp, "rtl/cic3.v", "rtl/tb_cic.v"], check=True, cwd=LAB)
            return parse(subprocess.run(["vvp", vvp], capture_output=True, text=True).stdout)
        except FileNotFoundError:
            return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    ap.add_argument("--quick", action="store_true", help="skip sdm2.spice")
    a = ap.parse_args()
    sim, bits = spice(a.ngspice, "sdm1")
    sim["d1_mean"] = sum(bits[20:220]) / 200
    if not a.quick:
        r, bits = spice(a.ngspice, "sdm2")
        sim.update(r)
        bits = bits[SKIP:SKIP + NBITS]
        sim["d2_sndr"] = m.sndr(bits, 64)
        sim["d2_amp"] = math.sqrt(4 * sum(m.spectrum(bits)[m.CYC - 2:m.CYC + 3]) / (0.375 * NBITS ** 2))
    v = rtl()
    if v is None:
        print("iverilog not found: install Icarus Verilog for the cic_dc and cic_mean checks")
    else:
        sim.update(v)
    sim.update(m.results())
    exp, bad = hand(a.quick), 0
    print(f"{'check':10s} {'simulated':>12s} {'hand':>12s} {'error':>8s}  formula")
    for name, (h, tol, text) in exp.items():
        if name not in sim:
            print(f"{name:10s} {'missing':>12s}")
            bad += 1
            continue
        err = abs(sim[name] - h) / abs(h)
        ok = err <= tol
        bad += not ok
        print(f"{name:10s} {sim[name]:12.5g} {h:12.5g} {100 * err:7.2f}%  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass\n")
    for name, text in INFO:
        if name in sim:
            print(f"  {name:9s} {sim[name]:10.4g}  {text}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
