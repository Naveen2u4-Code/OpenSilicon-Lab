#!/usr/bin/env python3
"""Capstone: system model of the 8-bit SAR ADC. Milestone 1 of the project.

The same algorithm and the same non-idealities as the testbench's front-end models
(tb/tb_adc.sv), in NumPy, so thousands of chips can be simulated in seconds:

  - a capacitor DAC of 256 unit capacitors (bit i = 2^i units, plus one dummy), each with a
    random error of sigma % (Gaussian): vdac = VREF * (units switched to VREF) / (all units)
  - comparator noise (LSB rms, per decision) and offset (LSB)

From the DAC weights it computes the static errors exactly (the code transition levels of a
SAR ADC are the DAC levels): DNL, INL, missing codes. From a coherent sine it computes SNDR
and ENOB with the same FFT as scripts/enob.py. Over many random chips (Monte Carlo) it gives
the yield against the specification, which is what decides how big the unit capacitor must be.

usage (from the project folder):
  python3 model/sar_model.py                         one ideal chip
  python3 model/sar_model.py --sigma 1 --noise 0.3   one chip with errors
  python3 model/sar_model.py --sigma 5 --mc 500      Monte Carlo: ENOB, DNL, INL, yield
  python3 model/sar_model.py --sweep                 yield against unit-capacitor mismatch
"""
import argparse, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from enob import analyse                                     # noqa: E402

N, VREF = 8, 1.8
CODES = 1 << N
LSB = VREF / CODES
SPEC = {"enob": 7.5, "dnl": 0.5, "inl": 1.0}                 # docs/spec.md


def dac_weights(sigma_pct, rng):
    """Voltage of each bit (MSB last) for one chip; sigma in % of a unit capacitor."""
    unit = 1.0 + sigma_pct / 100.0 * rng.standard_normal(CODES)
    w = np.array([unit[(1 << i) - 1:(1 << (i + 1)) - 1].sum() for i in range(N)])
    return VREF * w / unit.sum()


def convert(vin, w, noise_lsb=0.0, offset_lsb=0.0, rng=None):
    """SAR conversion of an array of sampled inputs, MSB first, as in rtl/sar_ctrl.sv."""
    vin = np.asarray(vin, dtype=float)
    res = np.zeros(vin.shape, dtype=int)
    vres = np.zeros(vin.shape)
    for i in range(N - 1, -1, -1):
        vtrial = vres + w[i]
        n = noise_lsb * rng.standard_normal(vin.shape) if noise_lsb else 0.0
        keep = vin + (offset_lsb + n) * LSB >= vtrial
        res |= keep.astype(int) << i
        vres = np.where(keep, vtrial, vres)
    return res


def static_errors(w):
    """Transition level of code k is the DAC voltage of code k (k = 1 .. 255)."""
    bits = (np.arange(CODES)[:, None] >> np.arange(N)) & 1
    t = bits @ w                                              # t[k] = vdac(k)
    width = np.diff(t[1:]) / LSB                              # code widths of codes 1 .. 254
    dnl = width - 1.0
    inl = (t[1:] - np.arange(1, CODES) * LSB) / LSB
    return dnl, inl, int(np.sum(width <= 0))


def sine(ns=1024, m=63, amp=0.98):
    k = np.arange(ns)
    return VREF / 2 + amp * VREF / 2 * np.sin(2 * np.pi * m * k / ns)


def one_chip(sigma, noise, offset, rng, vin):
    w = dac_weights(sigma, rng)
    codes = convert(vin, w, noise, offset, rng)
    dnl, inl, missing = static_errors(w)
    r = analyse(codes)
    ok = r["enob"] >= SPEC["enob"] and np.abs(dnl).max() < SPEC["dnl"] and np.abs(inl).max() < SPEC["inl"] and missing == 0
    return r["enob"], np.abs(dnl).max(), np.abs(inl).max(), missing, ok


def monte_carlo(sigma, noise, offset, runs, seed):
    rng = np.random.default_rng(seed)
    vin = sine()
    res = np.array([one_chip(sigma, noise, offset, rng, vin) for _ in range(runs)], dtype=float)
    return {"enob_mean": res[:, 0].mean(), "enob_min": res[:, 0].min(), "dnl_max": res[:, 1].max(),
            "inl_max": res[:, 2].max(), "missing": int((res[:, 3] > 0).sum()), "yield": 100 * res[:, 4].mean()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sigma", type=float, default=0.0, help="unit-capacitor mismatch, %% rms")
    ap.add_argument("--noise", type=float, default=0.0, help="comparator noise, LSB rms")
    ap.add_argument("--offset", type=float, default=0.0, help="comparator offset, LSB")
    ap.add_argument("--mc", type=int, default=0, help="Monte Carlo: number of chips")
    ap.add_argument("--sweep", action="store_true", help="yield against unit-capacitor mismatch")
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    print(f"spec: ENOB >= {SPEC['enob']}, |DNL| < {SPEC['dnl']} LSB, |INL| < {SPEC['inl']} LSB, no missing codes")

    if a.sweep:
        print(f"\n{'sigma_u %':>9} {'noise LSB':>9} {'ENOB mean':>9} {'ENOB min':>9} {'DNL max':>8} {'INL max':>8} {'yield %':>8}   (200 chips each)")
        for noise in (0.0, 0.2):
            for sigma in (0.5, 1, 2, 3, 5, 7, 10):
                r = monte_carlo(sigma, noise, 0.0, 200, a.seed)
                print(f"{sigma:9.1f} {noise:9.1f} {r['enob_mean']:9.2f} {r['enob_min']:9.2f} {r['dnl_max']:8.2f} {r['inl_max']:8.2f} {r['yield']:8.1f}")
        return

    if a.mc:
        r = monte_carlo(a.sigma, a.noise, a.offset, a.mc, a.seed)
        print(f"Monte Carlo, {a.mc} chips, sigma_u = {a.sigma} %, noise = {a.noise} LSB, offset = {a.offset} LSB")
        print(f"RESULT enob_mean {r['enob_mean']:.3f}")
        print(f"RESULT enob_min {r['enob_min']:.3f}")
        print(f"RESULT dnl_max {r['dnl_max']:.3f}")
        print(f"RESULT inl_max {r['inl_max']:.3f}")
        print(f"RESULT chips_with_missing_codes {r['missing']}")
        print(f"RESULT yield_pct {r['yield']:.1f}")
        return

    rng = np.random.default_rng(a.seed)
    enob, dnl, inl, missing, ok = one_chip(a.sigma, a.noise, a.offset, rng, sine())
    print(f"one chip: sigma_u = {a.sigma} %, noise = {a.noise} LSB, offset = {a.offset} LSB")
    print(f"RESULT enob {enob:.3f}")
    print(f"RESULT dnl_max {dnl:.3f}")
    print(f"RESULT inl_max {inl:.3f}")
    print(f"RESULT missing_codes {missing}")
    print(f"RESULT meets_spec {int(ok)}")


if __name__ == "__main__":
    main()
