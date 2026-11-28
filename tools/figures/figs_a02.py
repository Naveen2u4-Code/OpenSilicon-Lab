"""A02 · Semiconductor devices and MOSFETs."""
import schemdraw.elements as e
from schem import Fig, registry, NOTE

FIGS, fig = registry()
P_FILL, N_FILL, NP_FILL, OX_FILL, POLY_FILL = "#fde8e4", "#e3ecfd", "#c9dafb", "#e9e9ef", "#d6d8e6"


def battery(f, p, q, text=None, side=None):
    return f._two(e.Battery(), p, q, text, side, gap=0.6)


def region(f, x0, y0, x1, y1, fill, text=None, dashed=False):
    r = e.Rect(corner1=(x0, y0), corner2=(x1, y1)).at((0, 0)).theta(0).fill(fill)
    if dashed:
        r.linestyle("--")
    f.add(r)
    if text:
        f.text(((x0 + x1) / 2, (y0 + y1) / 2), text, "center")


@fig("pn_equilibrium", ("h4", "Equilibrium"),
     "A PN junction: p region on the left, n region on the right, and between them a depletion region with fixed negative ions on the p side and positive ions on the n side; the built-in field points from n to p.",
     "The PN junction in equilibrium: the depletion region holds fixed ions and an electric field E that pushes carriers back.")
def pn_equilibrium():
    f = Fig()
    region(f, 0, 0, 3.2, 2.0, P_FILL, "p   (holes)")
    region(f, 3.2, 0, 4.0, 2.0, "#ffffff"); region(f, 4.0, 0, 4.8, 2.0, "#ffffff")
    region(f, 4.8, 0, 8.0, 2.0, N_FILL, "n   (electrons)")
    for y in (0.45, 1.0, 1.55):
        f.text((3.6, y), "−", "center"); f.text((4.4, y), "+", "center")
    f.arrow((4.6, -0.5), (3.4, -0.5), "E", "bottom")
    f.wire((3.2, 2.0), (3.2, 2.5)); f.wire((4.8, 2.0), (4.8, 2.5))
    f.text((4.0, 2.55), "depletion region", "top", gap=0.05, color=NOTE, size=11)
    return f


@fig("pn_reverse", ("h4", "Reverse bias"),
     "A diode reverse biased by a source VR: the positive terminal connects to the cathode, and only a tiny leakage current flows.",
     "Reverse bias: V<sub>R</sub> on the cathode widens the depletion region; only leakage flows.")
def pn_reverse():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_R", "left"); f.wire((0, 2.6), (2.6, 2.6))
    f.diode((2.6, 0), (2.6, 2.6), "D"); f.wire((2.6, 0), (0, 0))
    f.text((3.2, 0.5), "I ≈ 0", "right", gap=0, color=NOTE, size=11)
    return f


@fig("pn_forward", ("h4", "Forward bias"),
     "A diode forward biased by a source VF through a resistor R, carrying current ID with voltage VD across it.",
     "Forward bias: the barrier drops and I<sub>D</sub> = I<sub>S</sub>(e<sup>V<sub>D</sub>/V<sub>T</sub></sup> − 1) flows.")
def pn_forward():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_F", "left"); f.res((0, 2.6), (2.8, 2.6), "R")
    f.diode((2.8, 2.6), (2.8, 0), "V_D", "left"); f.wire((2.8, 0), (0, 0))
    f.arrow((3.4, 2.0), (3.4, 0.8), "I_D", "right")
    return f


@fig("diode_models", ("h4", "Three models"),
     "Three diode models side by side: the ideal diode as a switch, the constant-voltage model as an ideal diode in series with a battery VD,on, and the exponential model.",
     "Three diode models: ideal switch, constant voltage drop V<sub>D,on</sub>, and the full exponential.")
def diode_models():
    f = Fig()
    # ideal
    f.term((0, 2.8)); f.diode((0, 2.8), (0, 0)); f.term((0, 0)); f.text((0, -0.6), "ideal", "center", color=NOTE, size=11)
    f.text((0.45, 1.4), "short or open", "right", gap=0, color=NOTE, size=11)
    # constant voltage
    x = 4.6
    f.term((x, 2.8)); f.diode((x, 2.8), (x, 1.4)); battery(f, (x, 1.4), (x, 0), "V_{D,on}"); f.term((x, 0))
    f.text((x, -0.6), "constant voltage", "center", color=NOTE, size=11)
    # exponential
    x = 9.2
    f.term((x, 2.8)); f.diode((x, 2.8), (x, 0)); f.term((x, 0))
    f.text((x + 0.5, 1.4), "I_D = I_S e^{V_D/V_T}", "right", gap=0)
    f.text((x, -0.6), "exponential", "center", color=NOTE, size=11)
    return f


@fig("rectifier", ("h4", "Rectifiers"),
     "Half-wave rectifier: a sine source vin, diode D1 in series, a reservoir capacitor C and load RL across the output vout.",
     "Half-wave rectifier with a reservoir capacitor: D<sub>1</sub> charges C to the peak, R<sub>L</sub> discharges it between peaks.")
def rectifier():
    f = Fig()
    f.vsin((0, 0), (0, 2.6), "v_{in}", "left"); f.diode((0, 2.6), (2.8, 2.6), "D_1")
    f.dot((2.8, 2.6)); f.cap((2.8, 2.6), (2.8, 0), "C"); f.wire((2.8, 2.6), (4.6, 2.6)); f.dot((4.6, 2.6))
    f.res((4.6, 2.6), (4.6, 0), "R_L"); f.wire((4.6, 2.6), (5.6, 2.6)); f.term((5.6, 2.6), "v_{out}")
    f.wire((0, 0), (5.6, 0)); f.dot((2.8, 0)); f.dot((4.6, 0)); f.gnd((1.4, 0)); f.dot((1.4, 0))
    return f


@fig("limiter_doubler", ("h4", "Limiters and doublers"),
     "Left: a limiter, with input through R to the output and a diode in series with battery VB from the output to ground. Right: a voltage doubler with C1, D1, D2 and C2 giving an output near twice the input peak.",
     "Left: a limiter clips the output at V<sub>B</sub> + V<sub>D,on</sub>. Right: a voltage doubler, output ≈ 2V<sub>p</sub>.")
def limiter_doubler():
    f = Fig()
    f.term((0, 2.6), "v_{in}", "left"); f.res((0, 2.6), (2.6, 2.6), "R"); f.dot((2.6, 2.6))
    f.wire((2.6, 2.6), (3.6, 2.6)); f.term((3.6, 2.6), "v_{out}")
    f.diode((2.6, 2.6), (2.6, 1.2)); battery(f, (2.6, 1.2), (2.6, -0.2), "V_B")
    f.gnd((2.6, -0.2))
    x = 6.8
    f.vsin((x, 0), (x, 2.6), "v_{in}", "left"); f.cap((x, 2.6), (x + 2.4, 2.6), "C_1"); f.dot((x + 2.4, 2.6))
    f.diode((x + 2.4, 0), (x + 2.4, 2.6), "D_1"); f.diode((x + 2.4, 2.6), (x + 4.8, 2.6), "D_2")
    f.dot((x + 4.8, 2.6)); f.cap((x + 4.8, 2.6), (x + 4.8, 0), "C_2"); f.wire((x + 4.8, 2.6), (x + 5.8, 2.6)); f.term((x + 5.8, 2.6), "v_{out}")
    f.wire((x, 0), (x + 4.8, 0)); f.dot((x + 2.4, 0)); f.gnd((x + 1.2, 0)); f.dot((x + 1.2, 0))
    return f


@fig("mos_structure", ("h4", "Structure and the channel"),
     "Cross-section of an NMOS transistor: p-type substrate, n+ source and drain regions, thin gate oxide and gate on top, with terminals S, G, D and B and the channel of length L under the oxide.",
     "NMOS cross-section: n<sup>+</sup> source and drain in a p substrate, gate over a thin oxide. Above V<sub>TH</sub> an electron channel of length L forms under the oxide.")
def mos_structure():
    f = Fig()
    region(f, 0, 0, 8.4, 2.6, P_FILL)
    f.text((4.2, 0.6), "p-type substrate", "center")
    region(f, 0.8, 1.8, 2.8, 2.6, NP_FILL, "n^+")
    region(f, 5.6, 1.8, 7.6, 2.6, NP_FILL, "n^+")
    region(f, 2.6, 2.6, 5.8, 2.85, OX_FILL)
    region(f, 2.6, 2.85, 5.8, 3.5, POLY_FILL, "gate")
    f.add(e.Line().at((2.8, 2.45)).to((5.6, 2.45)).linestyle("--").color("#3b6fd8"))
    f.text((4.2, 2.2), "channel", "center", color="#3b6fd8", size=11)
    f.wire((1.8, 2.6), (1.8, 4.3)); f.term((1.8, 4.3), "S", "top")
    f.wire((4.2, 3.5), (4.2, 4.3)); f.term((4.2, 4.3), "G", "top")
    f.wire((6.6, 2.6), (6.6, 4.3)); f.term((6.6, 4.3), "D", "top")
    f.wire((4.2, 0), (4.2, -0.6)); f.term((4.2, -0.6), "B", "bottom")
    f.add(e.Line().at((2.8, 1.45)).to((5.6, 1.45)).color(NOTE))
    f.add(e.Line().at((2.8, 1.25)).to((2.8, 1.65)).color(NOTE)); f.add(e.Line().at((5.6, 1.25)).to((5.6, 1.65)).color(NOTE))
    f.text((4.2, 1.45), "L", "top", gap=0.12, color=NOTE)
    f.text((5.95, 2.72), "oxide", "right", gap=0, color=NOTE, size=11)
    return f


@fig("mos_iv", ("h4", "Current: triode and saturation"),
     "Test circuit for the MOSFET I-V curves: NMOS M1 with source VGS at the gate and source VDS at the drain, drain current ID.",
     "Measuring the I–V curves: sweep V<sub>DS</sub> at several V<sub>GS</sub> and record I<sub>D</sub>.")
def mos_iv():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.d, (0, 1.0), (2.6, 1.0)); f.vsrc((2.6, -2.6), (2.6, 1.0), "V_{DS}")
    f.wire(m.g, (-1.8, m.g[1])); f.vsrc((-1.8, -2.6), (-1.8, m.g[1]), "V_{GS}", "left")
    f.wire(m.s, (0, -2.6)); f.wire((-1.8, -2.6), (2.6, -2.6)); f.dot((0, -2.6)); f.gnd((0, -2.6))
    f.arrow((0.45, 0.9), (0.45, 0.2), "I_D", "right")
    return f


@fig("mos_ss", ("h4", "The model and PMOS"),
     "MOSFET small-signal model: the gate is an open circuit; between drain and source a controlled current source gm vgs in parallel with ro and a second controlled source gmb vbs.",
     "The small-signal model: g<sub>m</sub>v<sub>gs</sub>, r<sub>o</sub> and, when the source is not at the substrate potential, g<sub>mb</sub>v<sub>bs</sub>. The PMOS model is identical.")
def mos_ss():
    f = Fig()
    f.term((-2.4, 2.6), "G", "left"); f.text((-2.4, 1.85), "+", "center"); f.text((-2.4, 1.3), "v_{gs}", "center"); f.text((-2.4, 0.75), "−", "center")
    f.wire((-2.4, 0), (0, 0)); f.cisrc((0, 2.6), (0, 0), "g_m v_{gs}")
    f.res((2.6, 2.6), (2.6, 0), "r_o"); f.cisrc((4.8, 2.6), (4.8, 0), "g_{mb} v_{bs}")
    f.wire((0, 2.6), (6.8, 2.6)); f.wire((0, 0), (6.8, 0))
    for x in (2.6, 4.8):
        f.dot((x, 2.6)); f.dot((x, 0))
    f.term((6.8, 2.6), "D"); f.term((6.8, 0), "S")
    return f


@fig("bjt_op", ("h4", "Operation"),
     "An npn transistor biased in the active region: base current IB, collector current IC, emitter current IE, with VBE across the base-emitter junction.",
     "The npn transistor in the active region: base-emitter forward biased, base-collector reverse biased, I<sub>C</sub> = βI<sub>B</sub>.")
def bjt_op():
    f = Fig()
    q = f.npn((0, 0), name="Q_1")
    f.wire(q.b, (-1.6, 0)); f.term((-1.6, 0), "B", "left")
    f.wire(q.c, (q.c[0], 1.6)); f.term((q.c[0], 1.6), "C", "top")
    f.wire(q.e, (q.e[0], -1.6)); f.term((q.e[0], -1.6), "E", "bottom")
    f.arrow((-1.4, 0.35), (-0.5, 0.35), "I_B", "top")
    f.arrow((q.c[0] + 0.4, 1.5), (q.c[0] + 0.4, 0.9), "I_C", "right")
    f.arrow((q.e[0] + 0.4, -0.9), (q.e[0] + 0.4, -1.5), "I_E", "right")
    return f


@fig("hybrid_pi", ("h4", "Equations"),
     "Bipolar small-signal hybrid-pi model: r-pi between base and emitter with v-pi across it, a controlled current source gm v-pi from collector to emitter, and ro in parallel.",
     "The hybrid-π model: r<sub>π</sub> = β/g<sub>m</sub> between base and emitter, g<sub>m</sub>v<sub>π</sub> with g<sub>m</sub> = I<sub>C</sub>/V<sub>T</sub>, and r<sub>o</sub>.")
def hybrid_pi():
    f = Fig()
    f.term((-2.0, 2.6), "B", "left"); f.wire((-2.0, 2.6), (-0.6, 2.6)); f.res((-0.6, 2.6), (-0.6, 0), "r_π")
    f.text((-1.25, 1.95), "+", "center"); f.text((-1.25, 1.3), "v_π", "center"); f.text((-1.25, 0.65), "−", "center")
    f.cisrc((1.6, 2.6), (1.6, 0), "g_m v_π"); f.res((3.8, 2.6), (3.8, 0), "r_o")
    f.wire((1.6, 2.6), (5.0, 2.6)); f.dot((3.8, 2.6)); f.term((5.0, 2.6), "C")
    f.wire((-2.0, 0), (5.0, 0)); f.dot((-0.6, 0)); f.dot((1.6, 0)); f.dot((3.8, 0)); f.term((-2.0, 0), "E", "left"); f.term((5.0, 0), "E")
    return f
