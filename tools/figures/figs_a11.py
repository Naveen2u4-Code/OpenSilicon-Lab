"""A11 · References."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


def gate_label(f, m, text, side):
    x, y = m.g
    x2 = x - 0.6 if side == "left" else x + 0.6
    f.wire(m.g, (x2, y)); f.text((x2, y), text, side, gap=0.12)


@fig("ptat_pair", ("h4", "PTAT: the difference of two VBEs"),
     "Two diode-connected bipolar transistors: Q1 (one unit) and Q2 (n units in parallel), each fed by the same current I from the supply. The voltage difference between their emitters is delta VBE.",
     "Two junctions at the same current but different area: ΔV<sub>BE</sub> = V<sub>T</sub> ln n, proportional to absolute temperature.")
def ptat_pair():
    f = Fig()
    for x, name in ((0, "Q_1\\ (1\\times)"), (3.4, "Q_2\\ (n\\times)")):
        f.wire((x, 3.6), (x, 3.9)); f.vdd((x, 3.9))
        f.isrc((x, 3.6), (x, 1.6), "I")
        f.dot((x, 1.6))
        f.diode((x, 1.6), (x, 0.0)); f.text((x + 0.45, 0.8), "$" + name + "$", "right", gap=0)
        f.gnd((x, 0.0))
    f.wire((0, 1.6), (-0.9, 1.6)); f.term((-0.9, 1.6), "V_{BE1}", "left")
    f.wire((3.4, 1.6), (4.6, 1.6)); f.term((4.6, 1.6), "V_{BE2}", "right")
    return f


@fig("opamp_bg", ("h4", "Op-amp bandgap"),
     "Op-amp bandgap: the op-amp output drives two equal resistors R2. The left one goes to node X and diode-connected Q1 (one unit); the right one to node Y, then R1 and Q2 (n units). X goes to the op-amp's + input and Y to its - input; the op-amp output is VREF.",
     "The op-amp holds V<sub>X</sub> = V<sub>Y</sub>, so R<sub>1</sub> carries ΔV<sub>BE</sub>: I = V<sub>T</sub> ln n / R<sub>1</sub> and V<sub>REF</sub> = V<sub>BE1</sub> + (R<sub>2</sub>/R<sub>1</sub>) V<sub>T</sub> ln n.")
def opamp_bg():
    f = Fig()
    XL, XR, TOP = 0.0, 7.0, 6.2
    oa = f.opamp((1.3, 2.4), flip=True)
    # top bus from the op-amp output
    ox, oy = oa.out
    f.wire(oa.out, (ox + 0.5, oy), (ox + 0.5, TOP))
    f.wire((XL, TOP), (XR, TOP)); f.dot((ox + 0.5, TOP))
    f.wire((XR, TOP), (XR + 1.2, TOP)); f.term((XR + 1.2, TOP), "V_{REF}")
    # left branch: R2, X, Q1
    f.res((XL, TOP), (XL, 4.0), "R_2", "left"); f.dot((XL, 4.0)); f.text((XL - 0.15, 4.0), "X", "left", gap=0.1)
    f.diode((XL, 4.0), (XL, 0.6)); f.text((XL - 0.4, 2.3), "Q_1", "left", gap=0); f.gnd((XL, 0.6))
    f.wire((XL, 4.0), (0.8, 4.0), (0.8, oa.ni[1] if oa.ni[1] > oa.inv[1] else oa.inv[1]))
    top_in = oa.ni if oa.ni[1] > oa.inv[1] else oa.inv
    bot_in = oa.inv if top_in is oa.ni else oa.ni
    f.wire((0.8, top_in[1]), top_in)
    # right branch: R2, Y, R1, Q2
    f.res((XR, TOP), (XR, 4.0), "R_2"); f.dot((XR, 4.0)); f.text((XR + 0.15, 4.0), "Y", "right", gap=0.1)
    f.res((XR, 4.0), (XR, 2.2), "R_1")
    f.diode((XR, 2.2), (XR, 0.6)); f.text((XR + 0.4, 1.4), "Q_2\\ (n\\times)", "right", gap=0); f.gnd((XR, 0.6))
    f.wire((XR, 4.0), (5.6, 4.0), (5.6, 0.2), (1.0, 0.2), (1.0, bot_in[1]), bot_in)
    return f


@fig("selfbias_core", ("h4", "Self-biased core"),
     "Self-biased bandgap used in the lab: PMOS mirror M3, M4 (diode-connected) and M5 at the top; NMOS M1 (diode-connected) and M2 with gates tied; M1's source goes to Q1, M2's source through R1 to Q2 (n units); M5 copies the current into R2 and Q3, whose top is VREF.",
     "The lab's self-biased bandgap: M<sub>1</sub> = M<sub>2</sub> at equal current puts their sources at the same voltage, so R<sub>1</sub> carries ΔV<sub>BE</sub>. M<sub>5</sub> copies the PTAT current into R<sub>2</sub> + Q<sub>3</sub>.")
def selfbias_core():
    f = Fig()
    A, B, C, TOP = 0.0, 3.4, 6.8, 6.0
    YN = 2.8           # NMOS drains
    YT = 3.6           # p and n taps
    m3 = f.pmos((A, TOP), gate="right", name="M_3"); m4 = f.pmos((B, TOP), gate="left", name="M_4"); m5 = f.pmos((C, TOP), gate="left", name="M_5")
    f.wire((A, TOP), (C, TOP)); f.wire((B, TOP), (B, TOP + 0.5)); f.vdd((B, TOP + 0.5)); f.dot((B, TOP))
    f.wire(m3.g, m4.g)
    p = (B, YT)
    f.wire(m4.d, (B, YN)); f.dot(p); f.text((B + 0.15, YT), "p", "right", gap=0.05, size=12)
    f.wire(p, (2.2, YT), (2.2, m3.g[1])); f.dot((2.2, m3.g[1]))
    f.wire(p, (4.6, YT), (4.6, m5.g[1]), m5.g)
    m1 = f.nmos((A, YN), gate="right", name="M_1"); m2 = f.nmos((B, YN), gate="left", name="M_2")
    f.wire(m3.d, (A, YN))
    f.wire(m1.g, m2.g)
    f.dot((A, YT)); f.text((A - 0.15, YT), "n", "left", gap=0.05, size=12)
    f.wire((A, YT), (1.3, YT), (1.3, m1.g[1])); f.dot((1.3, m1.g[1]))
    f.diode(m1.s, (A, -1.0)); f.text((A - 0.4, 0.1), "Q_1", "left", gap=0); f.gnd((A, -1.0))
    f.res(m2.s, (B, -0.2), "R_1", "left")
    f.diode((B, -0.2), (B, -1.8)); f.text((B + 0.4, -1.0), "Q_2\\ (n\\times)", "right", gap=0); f.gnd((B, -1.8))
    f.wire(m5.d, (C, YN)); f.dot((C, YN)); f.wire((C, YN), (C + 1.2, YN)); f.term((C + 1.2, YN), "V_{REF}")
    f.res((C, YN), (C, 0.6), "R_2")
    f.diode((C, 0.6), (C, -1.0)); f.text((C + 0.4, -0.2), "Q_3", "right", gap=0); f.gnd((C, -1.0))
    return f


@fig("startup", ("h4", "Start-up circuit"),
     "Start-up circuit: weak PMOS Mpw with its gate grounded pulls node s up; Ms1, gated by s, pulls the core's PMOS gate node p down. M6 copies the core current into diode-connected Md, whose gate voltage g drives Ms2, which pulls s low once current flows.",
     "Start-up: while the core is off, the weak M<sub>pw</sub> holds s high and M<sub>s1</sub> pulls the PMOS gates (p) down. Once current flows, M<sub>6</sub> copies it into M<sub>d</sub>, M<sub>s2</sub> pulls s low, and M<sub>s1</sub> turns off.")
def startup():
    f = Fig()
    TOP = 4.4
    m6 = f.pmos((0, TOP), gate="left", name="M_6"); mpw = f.pmos((2.8, TOP), gate="right", name="M_{pw}")
    f.wire((0, TOP), (2.8, TOP)); f.wire((1.4, TOP), (1.4, TOP + 0.5)); f.vdd((1.4, TOP + 0.5)); f.dot((1.4, TOP))
    gate_label(f, m6, "p", "left"); gate_label(f, mpw, "0\\,V", "right")
    md = f.nmos((0, 2.0), gate="right", name="M_d"); ms2 = f.nmos((2.8, 2.0), gate="left", name="M_{s2}")
    f.wire(m6.d, (0, 2.0)); f.wire(mpw.d, (2.8, 2.0))
    f.wire(md.g, ms2.g)
    f.dot((0, 2.35)); f.wire((0, 2.35), (1.2, 2.35), (1.2, md.g[1])); f.dot((1.2, md.g[1])); f.text((1.35, 1.75), "g", "right", gap=0, size=11)
    f.gnd(md.s); f.gnd(ms2.s)
    s = (2.8, 2.35); f.dot(s); f.text((2.95, 2.35), "s", "right", gap=0.05, size=11)
    ms1 = f.nmos((6.4, 3.2), gate="left", name="M_{s1}")
    f.wire(s, (5.0, 2.35), (5.0, ms1.g[1]), ms1.g)
    f.gnd(ms1.s)
    f.wire((6.4, 3.2), (6.4, 3.9), (7.0, 3.9)); f.term((7.0, 3.9), "p\\ (core\\ PMOS\\ gates)", "right")
    return f
