#!/usr/bin/env python3
"""A14 lab: SAR and pipeline ADC models, and the FFT that measures them. Standard library only.

  python3 scripts/adc_models.py        print SNDR, ENOB and SFDR of a few converters
"""
import cmath, math, random

NFFT, CYC = 4096, 479     # coherent sampling: an odd number of sine periods in a power-of-two record


def fft(x):
    n = len(x)
    if n == 1:
        return [complex(x[0])]
    e, o = fft(x[0::2]), fft(x[1::2])
    t = [cmath.exp(-2j * math.pi * k / n) * o[k] for k in range(n // 2)]
    return [a + b for a, b in zip(e, t)] + [a - b for a, b in zip(e, t)]


def measure(codes):
    """SNDR, ENOB, SFDR (dB, bits, dB) of a coherent sine record."""
    m = sum(codes) / len(codes)
    p = [abs(v) ** 2 for v in fft([c - m for c in codes])[:NFFT // 2]]
    sig, rest = p[CYC], [v for k, v in enumerate(p) if k not in (0, CYC)]
    sndr = 10 * math.log10(sig / sum(rest))
    return sndr, (sndr - 1.76) / 6.02, 10 * math.log10(sig / max(rest))


def sine(noise=0.0, rng=None, amp=0.499):
    """NFFT samples between 0 and 1; noise is an rms value on the same scale."""
    return [0.5 + amp * math.sin(2 * math.pi * CYC * k / NFFT + 0.1) + (rng.gauss(0, noise) if noise else 0)
            for k in range(NFFT)]


def cap_weights(bits, sigma, rng):
    """Bit weights, LSB first, of a binary capacitor array. Each unit has a relative error sigma."""
    c = [2 ** k + rng.gauss(0, sigma * math.sqrt(2 ** k)) for k in range(bits)]
    total = sum(c) + 1 + rng.gauss(0, sigma)        # plus the dummy unit
    return [v / total for v in c]


def sar(v, w):
    acc, code = 0.0, 0
    for k in reversed(range(len(w))):
        if v >= acc + w[k]:
            acc += w[k]
            code |= 1 << k
    return code


def pipeline(v, stages=6, offset=(), gain=2.0, onebit=False):
    """1.5-bit stages (or plain 1-bit ones), then a 2-bit flash. v between 0 and 1; returns the output in LSB of stages + 2 bits."""
    x, out = 2 * v - 1, 0.0
    for i in range(stages):
        o = offset[i] if i < len(offset) else 0.0
        d = (1 if x > o else -1) if onebit else (1 if x > 0.25 + o else -1 if x < -0.25 + o else 0)
        out += d / 2 ** (i + 1)
        x = gain * x - d
    q = -0.75 if x < -0.5 else -0.25 if x < 0 else 0.25 if x < 0.5 else 0.75
    return (out + q / 2 ** stages) * 2 ** (stages + 1)


def results():
    r, rng = {}, random.Random(14)
    ideal = [2.0 ** k / 256 for k in range(8)]
    r["m_enob"] = measure([sar(v, ideal) for v in sine()])[1]
    r["m_sndr_n"] = measure([sar(v, ideal) for v in sine(0.5 / 256, rng)])[0]
    # DNL of the middle step, 127 -> 128, over 2000 capacitor arrays with 2 % unit mismatch
    d = []
    for _ in range(2000):
        w = cap_weights(8, 0.02, rng)
        d.append((w[7] - sum(w[:7])) * 256 - 1)
    r["m_dnl"] = math.sqrt(sum(v * v for v in d) / len(d))
    r["m_sndr_mis"], r["m_enob_mis"], r["m_sfdr_mis"] = measure([sar(v, cw) for cw in [cap_weights(8, 0.02, random.Random(3))] for v in sine()])
    off = [0.2, -0.2, 0.15, -0.1, 0.2, -0.2]
    r["m_pipe"] = measure([pipeline(v, offset=off) for v in sine()])[1]
    r["m_pipe1"] = measure([pipeline(v, offset=off, onebit=True) for v in sine()])[1]
    r["m_pipeg"] = measure([pipeline(v, gain=1.96) for v in sine()])[1]
    return r


if __name__ == "__main__":
    for k, v in results().items():
        print(f"{k:12s} {v:8.3f}")
