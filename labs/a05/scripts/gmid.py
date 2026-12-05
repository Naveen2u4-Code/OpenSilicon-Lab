#!/usr/bin/env python3
"""A05 lab: gm/ID lookup tables from the technology sweep, and sizing with them.

  python3 scripts/gmid.py table              print the sizing table for every L
  python3 scripts/gmid.py size --gm 1m --gmid 15 --L 0.5u [--write]
                                              size one transistor and print W, ID, VGS;
                                              --write saves them for spice/sized.spice
  python3 scripts/gmid.py plot               save data/gmid_curves.png (needs matplotlib)

Run spice/techsweep.spice first (make sweep). It writes data/nmos_L<len>, one file per
channel length, from a transistor with W = 10 um at VDS = 0.9 V.

The idea: gm/ID depends on how strongly the transistor is inverted, not on W. So the
current density ID/W, fT and gm/gds are all functions of gm/ID and L only. Pick gm/ID
and L for the trade-off you want; the tables then give every number you need.
"""
import argparse, math, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
W_SWEEP = 10e-6           # width used in spice/techsweep.spice
LENGTHS = ["0.18u", "0.5u", "1u", "2u"]
UT = 0.02585              # kT/q at 27 C


def num(s):
    """'0.5u' -> 5e-7, '1m' -> 1e-3, '15' -> 15."""
    mult = {"f": 1e-15, "p": 1e-12, "n": 1e-9, "u": 1e-6, "m": 1e-3, "k": 1e3, "meg": 1e6}
    s = s.strip().lower()
    for k in sorted(mult, key=len, reverse=True):
        if s.endswith(k):
            return float(s[: -len(k)]) * mult[k]
    return float(s)


def load(length):
    """Columns of data/nmos_L<length> as lists: vgs, id, gm, gds, cgg."""
    f = LAB / "data" / f"nmos_L{length}"
    if not f.exists():
        sys.exit(f"{f} not found: run 'make sweep' first")
    rows = [list(map(float, ln.split())) for ln in f.read_text().splitlines()[1:] if ln.strip()]
    return {k: [r[i] for r in rows] for i, k in enumerate(["vgs", "id", "gm", "gds", "cgg"])}


class Table:
    """Lookup table for one channel length, indexed by gm/ID.

    Only the part of the sweep above the gm/ID peak is used: there gm/ID falls
    monotonically as VGS rises, so every gm/ID value maps to one bias point."""

    def __init__(self, length):
        d = load(length)
        self.L = num(length)
        self.name = length
        gmid = [g / i if i > 0 else 0 for g, i in zip(d["gm"], d["id"])]
        # ignore the bottom of the sweep where the current is below 1 nA (gmin noise)
        start = max((k for k in range(len(gmid)) if d["id"][k] > 1e-9 * W_SWEEP / 1e-6),
                    key=lambda k: gmid[k])
        self.peak = gmid[start]
        self.rows = []    # (gm/ID, VGS, ID/W, fT, gm/gds), gm/ID descending
        for k in range(start, len(gmid)):
            ft = d["gm"][k] / (2 * math.pi * d["cgg"][k])
            self.rows.append((gmid[k], d["vgs"][k], d["id"][k] / W_SWEEP, ft, d["gm"][k] / d["gds"][k]))
        self.raw = d

    def at(self, gmid):
        """Interpolate (VGS, ID/W, fT, gm/gds) at a given gm/ID."""
        r = self.rows
        if not r[-1][0] <= gmid <= r[0][0]:
            raise ValueError(f"gm/ID = {gmid} is outside {r[-1][0]:.2f} .. {r[0][0]:.2f} for L = {self.name}")
        for a, b in zip(r, r[1:]):
            if b[0] <= gmid <= a[0]:
                t = (gmid - a[0]) / (b[0] - a[0])
                # ID/W changes by decades: interpolate it in log
                vgs = a[1] + t * (b[1] - a[1])
                jd = math.exp(math.log(a[2]) + t * (math.log(b[2]) - math.log(a[2])))
                ft = a[3] + t * (b[3] - a[3])
                av = a[4] + t * (b[4] - a[4])
                return vgs, jd, ft, av
        raise ValueError("no interval")

    def slope_factor(self):
        """n from the subthreshold slope: ID rises by 10x for every n UT ln(10) of VGS.

        Measured between ID/W = 1 nA/um and 10 nA/um, deep in weak inversion."""
        d = self.raw

        def vgs_at(jd):
            for k in range(1, len(d["id"])):
                j0, j1 = d["id"][k - 1] / W_SWEEP, d["id"][k] / W_SWEEP
                if j0 <= jd <= j1:
                    t = (math.log(jd) - math.log(j0)) / (math.log(j1) - math.log(j0))
                    return d["vgs"][k - 1] + t * (d["vgs"][k] - d["vgs"][k - 1])
            raise ValueError("current density not reached")
        swing = vgs_at(1e-9 / 1e-6 * 10) - vgs_at(1e-9 / 1e-6)    # volts per decade
        return swing / (UT * math.log(10)), swing


def size(gm, gmid, length):
    """Size one transistor: returns dict with ID, W, VGS, fT, gm/gds."""
    t = Table(length)
    vgs, jd, ft, av = t.at(gmid)
    i_d = gm / gmid
    return {"ID": i_d, "W": i_d / jd, "VGS": vgs, "fT": ft, "gm/gds": av, "ID/W": jd}


def cmd_table(_):
    print("Sizing table, VDS = 0.9 V (generic 180 nm NMOS)\n")
    for length in LENGTHS:
        t = Table(length)
        n, sw = t.slope_factor()
        print(f"L = {length:6s} peak gm/ID = {t.peak:5.1f} S/A   swing = {1e3 * sw:5.1f} mV/dec   n = {n:.2f}")
        print(f"   {'gm/ID':>6s} {'VGS':>7s} {'ID/W':>10s} {'fT':>10s} {'gm/gds':>7s}   square law Vov = 2/(gm/ID)")
        for g in (25, 20, 15, 10, 5):
            try:
                vgs, jd, ft, av = t.at(g)
            except ValueError:
                continue
            print(f"   {g:6.0f} {vgs:6.3f}V {jd * 1e-6 * 1e6:7.2f}uA/um {ft / 1e9:7.2f}GHz {av:7.1f}   {2 / g:5.3f} V")
        print()


def cmd_size(a):
    try:
        r = size(num(a.gm), float(a.gmid), a.L)
    except ValueError as e:
        sys.exit(f"cannot size: {e}")
    print(f"gm = {a.gm}S, gm/ID = {a.gmid} S/A, L = {a.L}")
    print(f"  ID     = {r['ID'] * 1e6:8.2f} uA      (gm / (gm/ID))")
    print(f"  ID/W   = {r['ID/W']:8.3f} A/m     (from the table)")
    print(f"  W      = {r['W'] * 1e6:8.2f} um      (ID / (ID/W))")
    print(f"  VGS    = {r['VGS']:8.3f} V")
    print(f"  fT     = {r['fT'] / 1e9:8.2f} GHz")
    print(f"  gm/gds = {r['gm/gds']:8.1f}")
    if a.write:
        write_param(r, a.L)
        print("wrote data/sized.param: now run  ngspice -b spice/sized.spice")


def write_param(r, length):
    """Save W, L and VGS where spice/sized.spice includes them."""
    (LAB / "data" / "sized.param").write_text(
        f".param w_sz={r['W']:.6g} l_sz={num(length):.6g} vgs_sz={r['VGS']:.6g}\n")


def cmd_plot(_):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        sys.exit("matplotlib is not installed: pip install matplotlib")
    fig, ax = plt.subplots(2, 2, figsize=(10, 7.5))
    for length in LENGTHS:
        t = Table(length)
        g = [r[0] for r in t.rows]
        ax[0][0].plot([r[1] for r in t.rows], g, label=f"L = {length}")
        ax[0][1].semilogy(g, [r[2] for r in t.rows])
        ax[1][0].semilogy(g, [r[3] for r in t.rows])
        ax[1][1].plot(g, [r[4] for r in t.rows])
    labels = [("VGS (V)", "gm/ID (S/A)"), ("gm/ID (S/A)", "ID/W (A/m = uA/um)"),
              ("gm/ID (S/A)", "fT (Hz)"), ("gm/ID (S/A)", "gm/gds")]
    for axis, (x, y) in zip(sum(ax.tolist(), []), labels):
        axis.set_xlabel(x); axis.set_ylabel(y); axis.grid(True, which="both", alpha=0.3)
    ax[0][0].legend()
    fig.suptitle("gm/ID design charts, generic 180 nm NMOS, VDS = 0.9 V")
    fig.tight_layout()
    out = LAB / "data" / "gmid_curves.png"
    fig.savefig(out, dpi=120)
    print(f"saved {out}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("table")
    s = sub.add_parser("size")
    s.add_argument("--gm", required=True, help="target gm, e.g. 1m")
    s.add_argument("--gmid", required=True, help="chosen gm/ID in S/A, e.g. 15")
    s.add_argument("--L", default="0.5u", choices=LENGTHS)
    s.add_argument("--write", action="store_true", help="write data/sized.param for spice/sized.spice")
    sub.add_parser("plot")
    a = ap.parse_args()
    {"table": cmd_table, "size": cmd_size, "plot": cmd_plot}[a.cmd](a)


if __name__ == "__main__":
    main()
