"""A05 · Single-stage amplifiers."""
from schem import Fig, registry

FIGS, fig = registry()


def cs_core(f, x=0, load="res", vin=True, out=True, rs=False, name="M_1"):
    """NMOS M1 with its drain at (x, 0); returns the pins."""
    m = f.nmos((x, 0), name=name)
    if vin:
        f.wire(m.g, (x - 2.0, m.g[1])); f.term((x - 2.0, m.g[1]), "v_{in}", "left")
    if out:
        f.dot((x, 0.6)); f.wire((x, 0.6), (x + 1.6, 0.6)); f.term((x + 1.6, 0.6), "v_{out}", "right")
        f.wire(m.d, (x, 0.6))
    if rs:
        f.dot(m.s); f.res(m.s, (x, m.s[1] - 2.2), "R_S"); f.gnd((x, m.s[1] - 2.2))
    else:
        f.gnd(m.s)
    return m


@fig("bias", ("h4", "Bias circuits"),
     "Common-source stage biased by a resistor divider R1, R2 at the gate, with drain resistor RD and source resistor RS.",
     "Biasing with a divider and source degeneration: I<sub>D</sub> ≈ (V<sub>G</sub> − V<sub>GS</sub>)/R<sub>S</sub>, much less sensitive to V<sub>TH</sub> than a divider alone.")
def bias():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.res((0, 3.0), m.d, "R_D"); f.vdd((0, 3.0))
    f.dot(m.s); f.res(m.s, (0, m.s[1] - 2.2), "R_S"); f.gnd((0, m.s[1] - 2.2))
    gx = -2.6
    f.wire(m.g, (gx, m.g[1])); f.dot((gx, m.g[1]))
    f.res((gx, 3.0), (gx, m.g[1]), "R_1", "left"); f.vdd((gx, 3.0))
    f.res((gx, m.g[1]), (gx, m.s[1] - 2.2), "R_2", "left"); f.gnd((gx, m.s[1] - 2.2))
    f.text((gx + 0.15, m.g[1] + 0.35), "V_G", "right", gap=0)
    return f


def look(f, p, q, text, side="right"):
    f.arrow(p, q, text, side, at="tail")


@fig("into_gate", ("h4", "Into the gate"),
     "Arrow looking into the gate of an NMOS transistor: the resistance is infinite.",
     "Looking into the gate: no DC current, so R<sub>in</sub> = ∞.")
def into_gate():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.d, (0, 0.8)); f.gnd(m.s)
    f.wire(m.g, (-1.2, m.g[1])); f.dot((-1.2, m.g[1]))
    look(f, (-2.9, m.g[1]), (-1.45, m.g[1]), "R_{in} = ∞", "top")
    return f


@fig("into_source", ("h4", "Into the source"),
     "Arrow looking into the source of an NMOS transistor whose gate is at AC ground: the resistance is about 1/gm.",
     "Looking into the source, gate at AC ground: R ≈ 1/g<sub>m</sub>, a low resistance.")
def into_source():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.d, (0, 0.8)); f.text((0, 0.8), "to load", "top", gap=0.15)
    f.wire(m.g, (-1.3, m.g[1])); f.gnd((-1.3, m.g[1]))
    f.wire(m.s, (0, -2.3)); f.dot((0, -2.3))
    look(f, (1.9, -2.3), (0.25, -2.3), "≈ 1/g_m", "right")
    return f


@fig("into_drain", ("h4", "Into the drain"),
     "Arrow looking into the drain of an NMOS transistor with a resistor RS at its source: the resistance is about gm ro RS.",
     "Looking into the drain with R<sub>S</sub> at the source: R ≈ r<sub>o</sub>(1 + g<sub>m</sub>R<sub>S</sub>), i.e. R<sub>S</sub> multiplied by about g<sub>m</sub>r<sub>o</sub>.")
def into_drain():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.d, (0, 0.9)); f.dot((0, 0.9))
    look(f, (1.9, 0.9), (0.25, 0.9), "≈ r_o(1 + g_m R_S)", "right")
    f.wire(m.g, (-1.3, m.g[1])); f.text((-1.3, m.g[1]), "V_b", "left")
    f.res(m.s, (0, m.s[1] - 2.2), "R_S"); f.gnd((0, m.s[1] - 2.2))
    return f


@fig("cs_res", ("h4", "Resistive load"),
     "Common-source stage: NMOS M1 with input at the gate, drain resistor RD to VDD, output at the drain.",
     "Common source with a resistor load.")
def cs_res():
    f = Fig()
    cs_core(f)
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2))
    return f


@fig("cs_isrc", ("h4", "Current-source load"),
     "Common-source stage with a PMOS current-source load M2 biased at Vb.",
     "Current-source load: PMOS M2, biased by V<sub>b</sub>, replaces R<sub>D</sub>.")
def cs_isrc():
    f = Fig()
    cs_core(f)
    p = f.pmos((0, 2.9), name="M_2")
    f.wire(p.d, (0, 0.6)); f.vdd((0, 2.9))
    f.wire(p.g, (-1.6, p.g[1])); f.text((-1.6, p.g[1]), "V_b", "left")
    return f


@fig("cs_diode", ("h4", "Diode-connected load"),
     "Common-source stage M1 with a diode-connected NMOS load M2 whose gate and drain are tied to VDD.",
     "Diode-connected load: M2 behaves like a resistor 1/g<sub>m2</sub>.")
def cs_diode():
    f = Fig()
    cs_core(f)
    m2 = f.nmos((0, 2.9), gate="left", name="M_2")
    f.wire(m2.s, (0, 0.6)); f.wire(m2.d, (0, 3.7)); f.vdd((0, 3.7))
    f.wire(m2.g, (-1.0, m2.g[1]), (-1.0, 3.3), (0, 3.3)); f.dot((0, 3.3))
    return f


@fig("cs_degen", ("h4", "Source degeneration"),
     "Common-source stage with drain resistor RD and source resistor RS.",
     "Source degeneration: R<sub>S</sub> in the source lowers and linearises the gain.")
def cs_degen():
    f = Fig()
    cs_core(f, rs=True)
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2))
    return f


@fig("cg", ("h4", "Common gate"),
     "Common-gate stage: gate at bias Vb, input applied at the source, output at the drain across RD.",
     "Common gate: the input drives the source; the gate sits at V<sub>b</sub> (AC ground).")
def cg():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.dot((0, 0.6)); f.wire(m.d, (0, 0.6)); f.wire((0, 0.6), (1.6, 0.6)); f.term((1.6, 0.6), "v_{out}", "right")
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2))
    f.wire(m.g, (-1.4, m.g[1])); f.text((-1.4, m.g[1]), "V_b", "left")
    f.wire(m.s, (0, -2.3), (-1.8, -2.3)); f.term((-1.8, -2.3), "v_{in}", "left")
    return f


@fig("sf", ("h4", "Source follower"),
     "Source follower: drain at VDD, input at the gate, output at the source with resistor RS to ground.",
     "Source follower: the output is taken at the source, one V<sub>GS</sub> below the input.")
def sf():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.d, (0, 0.9)); f.vdd((0, 0.9))
    f.wire(m.g, (-2.0, m.g[1])); f.term((-2.0, m.g[1]), "v_{in}", "left")
    f.dot((0, -2.1)); f.wire(m.s, (0, -2.1)); f.wire((0, -2.1), (1.6, -2.1)); f.term((1.6, -2.1), "v_{out}", "right")
    f.res((0, -2.1), (0, -4.3), "R_S"); f.gnd((0, -4.3))
    return f


@fig("cascode", ("h4", "Stacking a common gate on a CS stage"),
     "Cascode: input transistor M1 at the bottom, common-gate transistor M2 on top biased at Vb, current-source load I from VDD, output at M2's drain.",
     "The cascode: M2 (common gate) on top of M1 (common source). Node X barely moves.")
def cascode():
    f = Fig()
    m1 = f.nmos((0, -2.4), name="M_1")
    f.wire(m1.g, (-2.0, m1.g[1])); f.term((-2.0, m1.g[1]), "v_{in}", "left"); f.gnd(m1.s)
    m2 = f.nmos((0, 0), name="M_2")
    f.wire(m2.s, m1.d); f.dot((0, -2.1)); f.text((0.2, -2.05), "X", "right", gap=0.15)
    f.wire(m2.g, (-1.4, m2.g[1])); f.text((-1.4, m2.g[1]), "V_b", "left")
    f.dot((0, 0.6)); f.wire(m2.d, (0, 0.6)); f.wire((0, 0.6), (1.6, 0.6)); f.term((1.6, 0.6), "v_{out}", "right")
    f.isrc((0, 3.2), (0, 0.6), "I_{load}"); f.vdd((0, 3.2))
    return f


@fig("bjt_stages", ("h2", "6. The bipolar counterparts"),
     "Three bipolar stages side by side: common emitter with collector resistor RC, common base with the base at Vb and input at the emitter, and emitter follower with emitter resistor RE.",
     "The bipolar counterparts: common emitter, common base and emitter follower.")
def bjt_stages():
    f = Fig()
    # common emitter
    q = f.npn((-1.5, 0), name="Q_1")
    f.wire(q.b, (-2.6, 0)); f.term((-2.6, 0), "v_{in}", "left"); f.gnd(q.e)
    f.dot((q.c[0], 1.4)); f.wire(q.c, (q.c[0], 1.4)); f.wire((q.c[0], 1.4), (q.c[0] + 1.2, 1.4)); f.term((q.c[0] + 1.2, 1.4), "v_{out}", "right")
    f.res((q.c[0], 3.6), (q.c[0], 1.4), "R_C", "left"); f.vdd((q.c[0], 3.6))
    f.text((q.c[0], -4.0), "CE", "center")
    # common base
    x = 4.6
    q = f.npn((x, 0), name="Q_1")
    f.wire(q.b, (x - 0.9, 0)); f.text((x - 0.9, 0), "V_b", "left")
    f.wire(q.e, (q.e[0], -1.2), (x - 0.9, -1.2)); f.term((x - 0.9, -1.2), "v_{in}", "left")
    f.dot((q.c[0], 1.4)); f.wire(q.c, (q.c[0], 1.4)); f.wire((q.c[0], 1.4), (q.c[0] + 1.2, 1.4)); f.term((q.c[0] + 1.2, 1.4), "v_{out}", "right")
    f.res((q.c[0], 3.6), (q.c[0], 1.4), "R_C", "left"); f.vdd((q.c[0], 3.6))
    f.text((q.c[0], -4.0), "CB", "center")
    # emitter follower
    x = 10.2
    q = f.npn((x, 0), name="Q_1")
    f.wire(q.b, (x - 1.1, 0)); f.term((x - 1.1, 0), "v_{in}", "left")
    f.wire(q.c, (q.c[0], 1.4)); f.vdd((q.c[0], 1.4))
    f.dot((q.e[0], -1.2)); f.wire(q.e, (q.e[0], -1.2)); f.wire((q.e[0], -1.2), (q.e[0] + 1.2, -1.2)); f.term((q.e[0] + 1.2, -1.2), "v_{out}", "right")
    f.res((q.e[0], -1.2), (q.e[0], -3.2), "R_E", "left"); f.gnd((q.e[0], -3.2))
    f.text((q.e[0] - 0.75, -4.0), "EF", "center")
    return f
