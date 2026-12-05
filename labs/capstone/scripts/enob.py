#!/usr/bin/env python3
"""Capstone: dynamic performance of the ADC from its output codes.

The test signal is coherent (exactly M periods in NS samples), so the FFT needs no window:
the signal lands in one bin and everything else is noise and distortion.

  SNDR  = signal power / (all other power except DC)
  SFDR  = signal / largest other bin
  ENOB  = (SNDR - 1.76 dB) / 6.02 dB

usage:  python3 scripts/enob.py build/codes.txt [--plot build/spectrum.png]
"""
import argparse, sys
import numpy as np


def analyse(codes, nbits=8):
    x = np.asarray(codes, dtype=float)
    n = len(x)
    spec = np.abs(np.fft.rfft(x - x.mean())) ** 2
    spec[0] = 0.0
    k = int(np.argmax(spec))
    sig = spec[k]
    rest = spec.sum() - sig
    sndr = 10 * np.log10(sig / rest)
    others = spec.copy(); others[k] = 0
    sfdr = 10 * np.log10(sig / others.max())
    return {"n": n, "bin": k, "sndr": sndr, "sfdr": sfdr, "enob": (sndr - 1.76) / 6.02, "spec": spec}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("codes")
    ap.add_argument("--plot")
    a = ap.parse_args()
    codes = [int(l) for l in open(a.codes) if l.strip()]
    if len(codes) < 64:
        sys.exit("too few codes")
    r = analyse(codes)
    print(f"{r['n']} samples, signal in bin {r['bin']}")
    print(f"RESULT sndr_db {r['sndr']:.2f}")
    print(f"RESULT sfdr_db {r['sfdr']:.2f}")
    print(f"RESULT enob {r['enob']:.3f}")
    if a.plot:
        import matplotlib; matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        s = r["spec"]; db = 10 * np.log10(s / s.max() + 1e-20)
        f = np.arange(len(s)) / r["n"]
        fig, ax = plt.subplots(figsize=(8, 3.5))
        ax.plot(f, db, lw=0.8)
        ax.set_xlabel("frequency / fs"); ax.set_ylabel("dB relative to the signal"); ax.set_ylim(-110, 5)
        ax.set_title(f"SNDR {r['sndr']:.1f} dB, SFDR {r['sfdr']:.1f} dB, ENOB {r['enob']:.2f} bits")
        ax.grid(alpha=0.3); fig.tight_layout(); fig.savefig(a.plot, dpi=120)
        print("wrote", a.plot)


if __name__ == "__main__":
    main()
