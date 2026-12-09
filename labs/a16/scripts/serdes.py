#!/usr/bin/env python3
"""A16 lab: a 5 Gb/s serial link in Python. Standard library only.

  channel   skin-effect line, H(s) = exp(-k sqrt(s / w0)): its step response is erfc(k / (2 sqrt(w0 t)))
  CTLE      the transfer function of spice/ctle.spice, A (1 + s tz) / ((1 + s tp)(1 + s to))
  eye       cursors of the pulse response; worst-case eye by peak distortion analysis and by a PRBS15 pattern
  CDR       bang-bang (Alexander) clock recovery with a proportional and an integral path

  python3 scripts/serdes.py              eye with and without the CTLE, and the CDR's frequency tracking
  python3 scripts/serdes.py --loss 18    a longer channel (loss at the Nyquist frequency, dB)
"""
import argparse, math, random

UI = 200e-12                     # 5 Gb/s
OS = 32                          # samples per UI
SPAN = 64                        # length of the pulse response, in UI


def prbs(order, n=None):
    """PRBS7 (x^7 + x^6 + 1) or PRBS15 (x^15 + x^14 + 1) as 0/1, one full period unless n is given."""
    taps = {7: (7, 6), 15: (15, 14)}[order]
    state, out = (1 << order) - 1, []
    for _ in range(n or (1 << order) - 1):
        b = ((state >> (taps[0] - 1)) ^ (state >> (taps[1] - 1))) & 1
        state = ((state << 1) | b) & ((1 << order) - 1)
        out.append(b)
    return out


def period(bits):
    """Smallest p with bits[i] == bits[i + p] for the whole sequence repeated twice."""
    seq = bits + bits
    return next(p for p in range(1, len(bits) + 1) if all(seq[i] == seq[i + p] for i in range(len(bits))))


def channel_k(loss_db, fnyq=1 / (2 * UI), f0=1e9):
    """k for a loss of loss_db at fnyq. |H| = exp(-k sqrt(w / w0) cos 45 degrees)."""
    return loss_db / 20 * math.log(10) / (math.sqrt(fnyq / f0) * math.cos(math.pi / 4))


def pulse(loss_db, f0=1e9):
    """Response to one UI of +1, sampled OS times per UI: step(t) - step(t - UI)."""
    k, w0 = channel_k(loss_db), 2 * math.pi * f0
    dt = UI / OS
    step = [0.0] + [math.erfc(k / (2 * math.sqrt(w0 * i * dt))) for i in range(1, SPAN * OS + OS)]
    return [step[i] - (step[i - OS] if i >= OS else 0.0) for i in range(SPAN * OS)]


CTLE = dict(gm=1.2649e-3, rs=4e3, cs=40e-15, rd=2e3, cl=20e-15)    # the values of spice/ctle.spice


def ctle(x, gm, rs, cs, rd, cl):
    """Filter a waveform sampled at UI / OS by A (1 + s tz) / ((1 + s tp)(1 + s to)), bilinear transform."""
    a, tz = gm * rd / (1 + gm * rs / 2), rs * cs
    tp, to, T = tz / (1 + gm * rs / 2), rd * cl, UI / OS

    def first(x, num, den):
        b0, b1 = 1 + 2 * num / T, 1 - 2 * num / T
        a0, a1 = 1 + 2 * den / T, 1 - 2 * den / T
        y, xp, yp = [], 0.0, 0.0
        for v in x:
            yp = (b0 * v + b1 * xp - a1 * yp) / a0
            xp = v
            y.append(yp)
        return y
    return [a * v for v in first(first(x, tz, tp), 0.0, to)]


def cursors(p):
    """Sample the pulse response once per UI at the phase of its peak: h[0] is the main cursor."""
    m = max(range(len(p)), key=p.__getitem__)
    first = m % OS
    h = p[first::OS]
    return h, h.index(max(h)), first


def eye_pda(h, c):
    """Worst-case vertical eye for +/-1 symbols: 2 (h0 - sum of |ISI|)."""
    return 2 * (h[c] - sum(abs(v) for i, v in enumerate(h) if i != c))


def eye_pattern(p, phase, bits):
    """Vertical eye opening at one sampling phase for a bit pattern sent through the pulse response p."""
    h = p[phase::OS]
    sym = [2 * b - 1 for b in bits]
    n, lo1, hi0 = len(sym), 1e9, -1e9
    for i in range(n):
        y = sum(sym[(i - j) % n] * hj for j, hj in enumerate(h))
        if sym[(i - h.index(max(h))) % n] > 0:
            lo1 = min(lo1, y)
        else:
            hi0 = max(hi0, y)
    return lo1 - hi0


def eye_width(p, bits):
    """Fraction of the UI over which the PRBS7 eye is open."""
    opened = [ph for ph in range(OS) if eye_pattern(p, ph, bits) > 0]
    return len(opened) / OS if opened else 0.0


def cdr(ppm, n=40000, kp=4e-3, ki=2e-6, jitter=0.02, seed=16):
    """Bang-bang CDR on PRBS7 data whose clock is ppm away from ours. Returns the frequency it learned (ppm), and
    the rms and largest phase error in the second half (UI)."""
    rng = random.Random(seed)
    bits = prbs(7)
    th_in = ph = integ = 0.0
    learned, err = [], []
    for i in range(n):
        th_in += ppm * 1e-6                              # the incoming edges drift by ppm of a UI each UI
        if bits[i % 127] != bits[(i - 1) % 127]:          # an edge: the phase detector says early or late
            e = 1.0 if th_in + rng.gauss(0, jitter) > ph else -1.0
            integ += ki * e                              # integral path: learns the frequency (UI per UI)
            ph += kp * e                                 # proportional path: a fixed phase step
        ph += integ
        if i > n // 2:
            learned.append(integ)
            err.append(th_in - ph)
    return sum(learned) / len(learned) * 1e6, math.sqrt(sum(e * e for e in err) / len(err)), max(abs(e) for e in err)


def results(loss=12.0):
    r = {}
    r["prbs7_period"] = period(prbs(7))
    p = pulse(loss)
    q = ctle(p, **CTLE)
    for tag, pr in (("raw", p), ("ctle", q)):
        h, c, ph = cursors(pr)
        r[f"eye_{tag}"] = eye_pda(h, c) / (2 * h[c])           # as a fraction of the main cursor
        r[f"h0_{tag}"], r[f"h1_{tag}"] = h[c], h[c + 1]
        r[f"eyew_{tag}"] = eye_width(pr, prbs(7))
        r[f"pda_{tag}"], r[f"prbs_{tag}"] = eye_pda(h, c), eye_pattern(pr, ph, prbs(15))
    r["cdr_ppm"], r["cdr_rms"], r["cdr_pk"] = cdr(200)
    return r


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--loss", type=float, default=12.0, help="channel loss at 2.5 GHz (dB)")
    a = ap.parse_args()
    r = results(a.loss)
    print(f"PRBS7 repeats after {r['prbs7_period']} bits")
    for tag, name in (("raw", "no equaliser"), ("ctle", "with the CTLE")):
        print(f"{name:14s} main cursor {r['h0_' + tag]:.3f}, first post-cursor {r['h1_' + tag]:.3f}, "
              f"eye height {100 * r['eye_' + tag]:5.1f} % of the cursor, eye width {r['eyew_' + tag]:.2f} UI")
        print(f"{'':14s} worst case by peak distortion {r['pda_' + tag]:.4f}, by PRBS15 {r['prbs_' + tag]:.4f}")
    print(f"CDR at +200 ppm: learned {r['cdr_ppm']:.1f} ppm, phase error {r['cdr_rms']:.3f} UI rms, {r['cdr_pk']:.3f} UI peak")
