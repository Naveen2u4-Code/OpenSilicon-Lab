#!/usr/bin/env python3
"""A16 lab: inductance and resistance of a square spiral by PEEC, the method inside FastHenry. Standard library only.

Every straight piece of the spiral is cut into parallel filaments across its width and thickness. Each filament
has a resistance and a partial self-inductance; every pair of parallel filaments has a partial mutual inductance
(Grover's formula; perpendicular ones have none). The filaments of one piece share its voltage drop, the pieces
carry the same current, and a complex linear solve gives Z = R + j w L. At high frequency the current crowds into
the filaments nearest the edges and surfaces: skin and proximity effect. Not modelled: the substrate, the
capacitance between turns and to ground, and the underpass that brings the inner end out.

  python3 scripts/spiral.py                  L, R and Q of the lab's spiral from DC to 10 GHz
  python3 scripts/spiral.py --n 3 --w 8      another spiral (see --help)
"""
import argparse, cmath, math

MU0 = 4e-7 * math.pi


def segments(n, dout, w, s):
    """Centre lines of a square spiral with n turns, from the outer corner inwards: (start, direction, length)."""
    p, big = w + s, dout - w
    out, x, y = [], w / 2, w / 2
    dirs = [(1, 0), (0, 1), (-1, 0), (0, -1)]
    for j in range(4 * n):
        ln = big if j == 0 else big - p * ((j - 1) // 2)
        d = dirs[j % 4]
        out.append(((x, y), d, ln))
        x, y = x + d[0] * ln, y + d[1] * ln
    return out


def g(u, d):
    return u * math.asinh(u / d) - math.hypot(u, d)


def mutual(a1, b1, a2, b2, d):
    """Partial mutual inductance of two parallel filaments, spans [a1, b1] and [a2, b2] along their axis, d apart."""
    return MU0 / (4 * math.pi) * (g(b1 - a2, d) - g(b1 - b2, d) - g(a1 - a2, d) + g(a1 - b2, d))


def self_l(ln, w, t):
    """Partial self-inductance of a rectangular bar (Ruehli's approximation)."""
    return MU0 * ln / (2 * math.pi) * (math.log(2 * ln / (w + t)) + 0.5 + 0.2235 * (w + t) / ln)


def filaments(segs, w, t, nw, nt):
    """One record per filament: segment index, axis (0 = x, 1 = y), sign, span along the axis, cross-section position."""
    out = []
    for k, ((x, y), d, ln) in enumerate(segs):
        ax = 0 if d[0] else 1
        sg = d[ax]
        a = (x, y)[ax]
        span = (min(a, a + sg * ln), max(a, a + sg * ln))
        c = (y, x)[ax]                                  # coordinate across the width
        for i in range(nw):
            for m in range(nt):
                out.append((k, ax, sg, span, c - w / 2 + (i + 0.5) * w / nw, (m + 0.5) * t / nt))
    return out


def solve(a, b):
    """Gaussian elimination with partial pivoting: a x = b for a list of right-hand sides b (columns)."""
    n, m = len(a), len(b[0])
    a = [row[:] + brow[:] for row, brow in zip(a, b)]
    for c in range(n):
        piv = max(range(c, n), key=lambda r: abs(a[r][c]))
        a[c], a[piv] = a[piv], a[c]
        inv = 1 / a[c][c]
        rc = a[c]
        for r in range(c + 1, n):
            f = a[r][c] * inv
            if f:
                rr = a[r]
                for j in range(c, n + m):
                    rr[j] -= f * rc[j]
    x = [[0j] * m for _ in range(n)]
    for r in range(n - 1, -1, -1):
        for j in range(m):
            x[r][j] = (a[r][n + j] - sum(a[r][k] * x[k][j] for k in range(r + 1, n))) / a[r][r]
    return x


class Spiral:
    def __init__(self, n=4, dout=200e-6, w=10e-6, s=2e-6, t=3e-6, rho=2.8e-8, nw=7, nt=3):
        self.n, self.dout, self.w, self.s, self.t, self.rho = n, dout, w, s, t, rho
        self.segs = segments(n, dout, w, s)
        self.fil = filaments(self.segs, w, t, nw, nt)
        fw, ft = w / nw, t / nt
        nf = len(self.fil)
        self.R = [rho * (f[3][1] - f[3][0]) / (fw * ft) for f in self.fil]
        L = [[0.0] * nf for _ in range(nf)]
        for i, fi in enumerate(self.fil):
            L[i][i] = self_l(fi[3][1] - fi[3][0], fw, ft)
            for j in range(i + 1, nf):
                fj = self.fil[j]
                if fi[1] != fj[1]:
                    continue
                d = math.hypot(fi[4] - fj[4], fi[5] - fj[5])
                L[i][j] = L[j][i] = fi[2] * fj[2] * mutual(*fi[3], *fj[3], d)
        self.L = L

    def length(self):
        return sum(sg[2] for sg in self.segs)

    def din(self):
        return self.dout - 2 * (self.n * self.w + (self.n - 1) * self.s)

    def z(self, f):
        """Impedance from end to end at frequency f (Hz): R + j w L of the whole spiral."""
        nf, ns = len(self.fil), len(self.segs)
        w = 2 * math.pi * f
        zf = [[complex(self.R[i] if i == j else 0, w * self.L[i][j]) for j in range(nf)] for i in range(nf)]
        if f == 0:                                       # DC: only resistances; inductance from the current split
            zf = [[complex(self.R[i] if i == j else 0, 0) for j in range(nf)] for i in range(nf)]
        b = [[1.0 if self.fil[i][0] == k else 0.0 for k in range(ns)] for i in range(nf)]
        y = solve(zf, b)                                 # filament currents for 1 V across each segment
        ys = [[sum(y[i][k] for i in range(nf) if self.fil[i][0] == m) for k in range(ns)] for m in range(ns)]
        v = solve(ys, [[1.0] for _ in range(ns)])        # segment voltages for 1 A through every segment
        z = sum(v[k][0] for k in range(ns))
        if f == 0:                                       # add the inductance of the DC current distribution
            i = [sum(y[r][k] * v[k][0] for k in range(ns)).real for r in range(nf)]
            z += 1j * sum(i[a] * self.L[a][b] * i[b] for a in range(nf) for b in range(nf))
        return z


def wheeler(n, dout, din):
    """Modified Wheeler formula, square spiral (Mohan et al., 1999)."""
    davg, r = (dout + din) / 2, (dout - din) / (dout + din)
    return 2.34 * MU0 * n * n * davg / (1 + 2.75 * r)


def current_sheet(n, dout, din):
    """Current-sheet formula, square spiral (Mohan et al., 1999)."""
    davg, r = (dout + din) / 2, (dout - din) / (dout + din)
    return MU0 * n * n * davg * 1.27 / 2 * (math.log(2.07 / r) + 0.18 * r + 0.13 * r * r)


def results():
    sp = Spiral()
    r = {}
    z0 = sp.z(0)
    r["em_rdc"], r["em_ldc"] = z0.real, z0.imag
    for f, tag in ((1e9, "1g"), (2.4e9, "2g4"), (5e9, "5g"), (10e9, "10g")):
        z = sp.z(f)
        r[f"em_r{tag}"], r[f"em_l{tag}"], r[f"em_q{tag}"] = z.real, z.imag / (2 * math.pi * f), z.imag / z.real
    r["em_len"], r["em_din"] = sp.length(), sp.din()
    return r


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=4, help="turns")
    ap.add_argument("--dout", type=float, default=200, help="outer size (um)")
    ap.add_argument("--w", type=float, default=10, help="width (um)")
    ap.add_argument("--s", type=float, default=2, help="spacing (um)")
    ap.add_argument("--t", type=float, default=3, help="thickness (um)")
    a = ap.parse_args()
    sp = Spiral(a.n, a.dout * 1e-6, a.w * 1e-6, a.s * 1e-6, a.t * 1e-6)
    print(f"{a.n} turns, {a.dout:g} um outside, {sp.din() * 1e6:.0f} um inside, {len(sp.fil)} filaments, "
          f"{sp.length() * 1e6:.0f} um of track")
    print(f"modified Wheeler {wheeler(sp.n, sp.dout, sp.din()) * 1e9:.3f} nH, "
          f"current sheet {current_sheet(sp.n, sp.dout, sp.din()) * 1e9:.3f} nH")
    print(f"{'f (GHz)':>8s} {'R (ohm)':>9s} {'L (nH)':>8s} {'Q':>6s}")
    for f in (0, 0.5e9, 1e9, 2.4e9, 5e9, 10e9):
        z = sp.z(f)
        l = z.imag if f == 0 else z.imag / (2 * math.pi * f)
        q = "" if f == 0 else f"{z.imag / z.real:6.2f}"
        print(f"{f / 1e9:8.2f} {z.real:9.3f} {l * 1e9:8.3f} {q}")
