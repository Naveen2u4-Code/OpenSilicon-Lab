#!/usr/bin/env python3
"""A16 lab: linear model of the charge-pump PLL of spice/pll.spice. Standard library only.

  python3 scripts/pll_models.py        natural frequency, damping, bandwidth, phase margin and the step response
"""
import cmath, math

# the loop of pll.spice
ICP, R, C1, C2, N, KVCO, FREF = 20e-6, 10e3, 50e-12, 2.5e-12, 16, 450e6, 10e6


def wn_zeta(icp=ICP, r=R, c1=C1, n=N, kvco=KVCO):
    """Second-order theory, C2 left out. kvco in Hz/V, so Icp/(2 pi) * 2 pi Kvco = Icp Kvco."""
    wn = math.sqrt(icp * kvco / (n * c1))
    return wn, r * c1 * wn / 2


def open_loop(f, icp=ICP, r=R, c1=C1, c2=C2, n=N, kvco=KVCO):
    """Loop gain: charge pump Icp/(2 pi) A/rad, filter impedance, VCO 2 pi Kvco / s, divider 1/N."""
    s = 2j * math.pi * f
    z = (1 + s * r * c1) / (s * (c1 + c2) * (1 + s * r * c1 * c2 / (c1 + c2)))
    return icp / (2 * math.pi) * z * 2 * math.pi * kvco / s / n


def crossover(**kw):
    """Unity-gain frequency of the loop (Hz) and the phase margin there (degrees), by bisection on a log scale."""
    lo, hi = 1e3, 1e9
    for _ in range(100):
        mid = math.sqrt(lo * hi)
        lo, hi = (mid, hi) if abs(open_loop(mid, **kw)) > 1 else (lo, mid)
    return lo, 180 + math.degrees(cmath.phase(open_loop(lo, **kw)))


def step2(zeta, wn, tend=10e-6, dt=1e-10):
    """Output-frequency step response of the second-order loop, (2 zeta wn s + wn^2) / (s^2 + 2 zeta wn s + wn^2)."""
    x1 = x2 = 0.0
    out = []
    for _ in range(int(tend / dt)):
        x1, x2 = x1 + x2 * dt, x2 + (1 - wn * wn * x1 - 2 * zeta * wn * x2) * dt
        out.append(wn * wn * x1 + 2 * zeta * wn * x2)
    return out


def step3(df=0.5e6, tend=15e-6, dt=1e-10, icp=ICP, r=R, c1=C1, c2=C2, n=N, kvco=KVCO):
    """The same loop with C2, in the phase domain, after a reference step of df. Returns the output frequency change
    divided by N df, averaged over each reference period as the lab averages the ngspice phase."""
    th = vc = vz = t = 0.0
    out, acc, per = [], 0.0, round(1 / FREF / dt)
    for k in range(int(tend / dt)):
        t += dt
        ic = icp * (df * t - th / n)                     # phase error in cycles; Icp / (2 pi) per radian
        vc, vz = vc + (ic - (vc - vz) / r) / c2 * dt, vz + (vc - vz) / r / c1 * dt
        th += kvco * vc * dt                             # output phase in cycles
        acc += kvco * vc / n / df
        if (k + 1) % per == 0:
            out.append(acc / per)
            acc = 0.0
    return out


def results():
    wn, z = wn_zeta()
    fc, pm = crossover()
    s2 = step2(z, wn)
    return {"pll_wn": wn, "pll_zeta": z, "pll_os2": 100 * (max(s2) - 1), "pll_os3": 100 * (max(step3()) - 1),
            "pll_fc": fc, "pll_pm": pm}


if __name__ == "__main__":
    r = results()
    print(f"natural frequency  {r['pll_wn'] / 2 / math.pi / 1e3:8.1f} kHz   damping {r['pll_zeta']:.3f}")
    print(f"loop bandwidth     {r['pll_fc'] / 1e3:8.1f} kHz   phase margin {r['pll_pm']:.1f} degrees")
    print(f"overshoot after a frequency step: {r['pll_os2']:.1f} % without C2, {r['pll_os3']:.1f} % with it")
    print(f"control voltage in lock at {N * FREF / 1e6:g} MHz: {1 + (N * FREF - 107.5e6) / KVCO:.4f} V")
