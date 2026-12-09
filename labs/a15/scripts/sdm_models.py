#!/usr/bin/env python3
"""A15 lab: sigma-delta modulator models, the windowed FFT that measures them, and a CIC filter. Standard library only.

  python3 scripts/sdm_models.py        print the SNDR of several modulators
"""
import cmath, math, random

N, CYC = 32768, 13


def fft(x):
    n = len(x)
    if n == 1:
        return [complex(x[0])]
    e, o = fft(x[0::2]), fft(x[1::2])
    t = [cmath.exp(-2j * math.pi * k / n) * o[k] for k in range(n // 2)]
    return [a + b for a, b in zip(e, t)] + [a - b for a, b in zip(e, t)]


def spectrum(v):
    """Power spectrum with a Hann window: the bits do not repeat after the record, and a window
    keeps the large high-frequency noise from leaking into the signal band."""
    n = len(v)
    return [abs(z) ** 2 for z in fft([a * (0.5 - 0.5 * math.cos(2 * math.pi * k / n)) for k, a in enumerate(v)])[:n // 2]]


def sndr(v, osr, cyc=CYC):
    """SNDR in the band 0 .. fs/(2 OSR), in dB. The window spreads DC and the signal over a few bins."""
    p = spectrum(v)
    band = range(3, min(len(p), len(v) // (2 * osr) + 1))
    sig = sum(p[k] for k in band if abs(k - cyc) <= 2)
    return 10 * math.log10(sig / sum(p[k] for k in band if abs(k - cyc) > 2))


def sine(amp, n=N, cyc=CYC):
    return [amp * math.sin(2 * math.pi * cyc * k / n) for k in range(n)]


def quantise(x, levels):
    """levels = 2: the sign. Otherwise `levels` equally spaced values from -1 to +1."""
    if levels == 2:
        return 1.0 if x >= 0 else -1.0
    q = 2 / (levels - 1)
    return max(-1.0, min(1.0, (math.floor((x + 1) / q + 0.5)) * q - 1))


def mod1(u, levels=2, p=1.0):
    """First order. p < 1: the integrator leaks, 1 - p = 1/(op-amp gain)."""
    x, out = 0.0, []
    for s in u:
        v = quantise(x, levels)
        out.append(v)
        x = p * x + s - v
    return out


def mod2(u, levels=2, g=1.0, p=1.0):
    """Second order, two delaying half-gain integrators. g scales both gains (capacitor errors). The factor
    of 4 in front of a multi-bit quantiser restores the loop gain; a sign function does not need it."""
    a = b = 0.0
    out = []
    for s in u:
        v = quantise(4 * b, levels)
        out.append(v)
        a, b = p * a + 0.5 * g * (s - v), p * b + 0.5 * g * (a - v)
    return out


def ideal_snr(levels, osr, order, amp):
    """Signal over in-band quantisation noise when the noise is white before shaping."""
    q2 = (2 / (levels - 1)) ** 2 / 12
    shaped = math.pi ** (2 * order) / ((2 * order + 1) * osr ** (2 * order + 1))
    return 10 * math.log10(amp ** 2 / 2 / (q2 * shaped))


def dead_zone(gain):
    """Largest DC input that a leaky first-order modulator reports as exactly zero on average."""
    p, lo, hi = 1 - 1 / gain, 0.0, 0.5
    for _ in range(20):
        mid = (lo + hi) / 2
        v = mod1([mid] * 6000, p=p)
        lo, hi = (mid, hi) if abs(sum(v[2000:])) < 3 else (lo, mid)
    return lo


def cic_gain(f, r, order=3):
    """Gain of a sinc^order filter at f (in units of fs), from its impulse response."""
    h = [1.0]
    for _ in range(order):
        h = [sum(h[max(0, k - r + 1):k + 1]) / r for k in range(len(h) + r - 1)]
    return abs(sum(a * cmath.exp(-2j * math.pi * f * k) for k, a in enumerate(h)))


def decimate(v, r, order=3):
    """sinc^order filter, then keep one sample in r. The result has unity gain at DC."""
    for _ in range(order):
        acc, c = 0.0, [0.0]
        for a in v:
            acc += a
            c.append(acc)
        v = [(c[k + 1] - c[max(0, k - r + 1)]) / r for k in range(len(v))]
    return v[::r]


def results():
    r = {}
    # plain oversampling: 64 levels, no feedback. Random dither of one step makes the error white
    rng = random.Random(15)
    flat = [quantise(s + (rng.random() - 0.5) * 2 / 63, 64) for s in sine(0.95, cyc=479)]
    r["m_os"] = sndr(flat, 16, 479) - sndr(flat, 1, 479)
    u = sine(0.7)
    v1, v2 = mod1(u, 16), mod2(u, 16)
    r["m_lin1"], r["m_lin2"] = sndr(v1, 64), sndr(v2, 64)
    b1, b2 = mod1(sine(0.5)), mod2(sine(0.5))
    r["m_slope2"] = (sndr(v2, 128) - sndr(v2, 16)) / 3
    r["m_slope1"] = (sndr(v1, 128) - sndr(v1, 16)) / 3
    r["m_b1"], r["m_b2"], r["m_b2_32"] = sndr(b1, 64), sndr(b2, 64), sndr(b2, 32)
    r["m_gain"] = sndr(mod2(sine(0.5), g=1.1), 64)
    r["m_leak"] = sndr(mod2(sine(0.5), p=1 - 0.5 / 1000), 64)
    r["m_leak50"] = sndr(mod2(sine(0.5), p=1 - 0.5 / 50), 64)
    d = decimate(mod2(sine(0.5) + sine(0.5)), 16)
    r["m_dec"] = sndr(d[len(d) // 2:], 4)             # second half: steady state
    r["m_dead"] = dead_zone(50)
    r["m_cic"] = 20 * math.log10(cic_gain(1 / 128, 64))
    return r


if __name__ == "__main__":
    for k, v in results().items():
        print(f"{k:10s} {v:9.3f}")
