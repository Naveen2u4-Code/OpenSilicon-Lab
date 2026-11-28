"""A07 · Differential pairs."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()
DX = 3.0


def rail(f, x0, x1, y):
    f.wire((x0, y), (x1, y)); mid = (x0 + x1) / 2
    f.wire((mid, y), (mid, y + 0.6)); f.vdd((mid, y + 0.6)); f.dot((mid, y))


def pair(f, in1="V_{in1}", in2="V_{in2}", loads=True, outs=True):
    m1 = f.nmos((0, 0), gate="left", name="M_1"); m2 = f.nmos((DX, 0), gate="right", name="M_2")
    f.wire(m1.g, (-1.6, m1.g[1])); f.term((-1.6, m1.g[1]), in1, "left")
    f.wire(m2.g, (DX + 1.6, m2.g[1])); f.term((DX + 1.6, m2.g[1]), in2, "right")
    f.wire(m1.s, (0, -2.2), (DX, -2.2), m2.s); f.dot((DX / 2, -2.2)); f.text((DX / 2 + 0.15, -2.2), "P", "top", gap=0.15, size=11)
    if loads:
        f.res((0, 2.8), (0, 0.5), "R_D", "left"); f.res((DX, 2.8), (DX, 0.5), "R_D"); rail(f, 0, DX, 2.8)
        f.wire(m1.d, (0, 0.5)); f.wire(m2.d, (DX, 0.5))
        if outs:
            f.dot((0, 0.5)); f.dot((DX, 0.5))
            f.wire((0, 0.5), (-1.3, 0.5)); f.term((-1.3, 0.5), "V_{out1}", "left")
            f.wire((DX, 0.5), (DX + 1.3, 0.5)); f.term((DX + 1.3, 0.5), "V_{out2}", "right")
    return m1, m2


def tail_isrc(f, text="I_{SS}"):
    f.isrc((DX / 2, -2.2), (DX / 2, -4.4), text); f.gnd((DX / 2, -4.4))


@fig("diff_pair", ("h4", "The differential pair"),
     "MOS differential pair: M1 and M2 with drain resistors RD, their sources joined at node P and fed by a tail current source ISS; inputs Vin1 and Vin2 at the gates.",
     "The differential pair: the tail I<sub>SS</sub> is fixed, so the pair can only steer it between M<sub>1</sub> and M<sub>2</sub>.")
def diff_pair():
    f = Fig(); pair(f); tail_isrc(f); return f


@fig("bjt_pair", ("h4", "Bipolar pair"),
     "Bipolar differential pair: Q1 and Q2 with collector resistors RC, emitters joined and fed by a tail current IEE.",
     "Bipolar pair: about ±4V<sub>T</sub> (±100 mV) steers all of I<sub>EE</sub> to one side.")
def bjt_pair():
    f = Fig()
    q1 = f.npn((-0.75, 0)); q2 = f.npn((DX - 0.75, 0), flip=True)
    f.text((q1.c[0] + 0.35, 0.0), "Q_1", "right", gap=0.3); f.text((q2.c[0] - 0.35, 0.0), "Q_2", "left", gap=0.3)
    f.wire(q1.b, (-1.9, 0)); f.term((-1.9, 0), "V_{in1}", "left")
    f.wire(q2.b, (DX + 1.9, 0)); f.term((DX + 1.9, 0), "V_{in2}", "right")
    f.res((q1.c[0], 2.9), q1.c, "R_C", "left"); f.res((q2.c[0], 2.9), q2.c, "R_C"); rail(f, q1.c[0], q2.c[0], 2.9)
    f.wire(q1.e, (q1.e[0], -1.4), (q2.e[0], -1.4), q2.e); m = ((q1.e[0] + q2.e[0]) / 2, -1.4); f.dot(m)
    f.isrc(m, (m[0], -3.6), "I_{EE}"); f.gnd((m[0], -3.6))
    return f


@fig("cm_range", ("h4", "Common-mode range"),
     "Differential pair with both gates at the common-mode input VCM and the tail current provided by an NMOS transistor M3 biased at Vb.",
     "Common-mode range: M<sub>1</sub>, M<sub>2</sub> and the tail transistor M<sub>3</sub> must all stay saturated as V<sub>CM</sub> moves.")
def cm_range():
    f = Fig()
    pair(f, "V_{CM}", "V_{CM}", outs=False)
    m3 = f.nmos((DX / 2, -2.2), gate="left", name="M_3"); f.gnd(m3.s)
    f.wire(m3.g, (m3.g[0] - 0.8, m3.g[1])); f.text((m3.g[0] - 0.8, m3.g[1]), "V_b", "left")
    return f


@fig("half_circuit", ("h4", "Half-circuit for differential signals"),
     "Differential half-circuit: M1 with drain resistor RD and its source at AC ground, driven by plus vin over two.",
     "For differential signals node P is an AC ground, so each half is a CS stage: A<sub>DM</sub> = −g<sub>m</sub>(R<sub>D</sub> ‖ r<sub>o</sub>).")
def half_circuit():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.g, (-1.8, m.g[1])); f.term((-1.8, m.g[1]), "+v_{in}/2", "left")
    f.res((0, 2.8), (0, 0.5), "R_D"); f.vdd((0, 2.8)); f.wire(m.d, (0, 0.5)); f.dot((0, 0.5))
    f.wire((0, 0.5), (1.4, 0.5)); f.term((1.4, 0.5), "v_{out1}")
    f.gnd(m.s); f.text((0.3, -1.85), "P = AC ground", "right", gap=0, color=NOTE, size=11)
    return f


@fig("cm_half", ("h4", "Common-mode gain"),
     "Common-mode half-circuit: M1 with drain resistor RD and a source resistor of twice RSS to ground, driven by the common-mode input vCM.",
     "For common-mode signals each half sees 2R<sub>SS</sub> in its source: A<sub>CM</sub> ≈ −R<sub>D</sub>/(1/g<sub>m</sub> + 2R<sub>SS</sub>).")
def cm_half():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    f.wire(m.g, (-1.8, m.g[1])); f.term((-1.8, m.g[1]), "v_{CM}", "left")
    f.res((0, 2.8), (0, 0.5), "R_D"); f.vdd((0, 2.8)); f.wire(m.d, (0, 0.5)); f.dot((0, 0.5))
    f.wire((0, 0.5), (1.4, 0.5)); f.term((1.4, 0.5), "v_{out1}")
    f.res(m.s, (0, -4.0), "2R_{SS}"); f.gnd((0, -4.0))
    return f


@fig("offset", ("h4", "Offset"),
     "Differential pair with an offset voltage source VOS in series with the gate of M1, representing the mismatch of an otherwise ideal pair.",
     "Offset modelled as a source V<sub>OS</sub> in series with one input of an ideal, matched pair.")
def offset():
    f = Fig()
    m1 = f.nmos((0, 0), gate="left", name="M_1"); m2 = f.nmos((DX, 0), gate="right", name="M_2")
    f.vsrc((-2.8, m1.g[1]), m1.g, "V_{OS}", "top"); f.term((-2.8, m1.g[1]), "V_{in1}", "left")
    f.wire(m2.g, (DX + 1.6, m2.g[1])); f.term((DX + 1.6, m2.g[1]), "V_{in2}", "right")
    f.wire(m1.s, (0, -2.2), (DX, -2.2), m2.s); f.dot((DX / 2, -2.2))
    f.res((0, 2.8), m1.d, "R_D", "left"); f.res((DX, 2.8), m2.d, "R_D"); rail(f, 0, DX, 2.8)
    tail_isrc(f)
    return f


@fig("ota5t", ("h4", "Structure"),
     "Five-transistor OTA: NMOS input pair M1 and M2, PMOS current-mirror load with M3 diode-connected on the M1 side and M4 on the output side, and tail transistor M5 biased at Vb. The output is at the drains of M2 and M4; node X is at the drains of M1 and M3.",
     "The 5-transistor OTA: input pair M<sub>1</sub>/M<sub>2</sub>, mirror load M<sub>3</sub>/M<sub>4</sub>, tail M<sub>5</sub>. A<sub>v</sub> = g<sub>m1</sub>(r<sub>o2</sub> ‖ r<sub>o4</sub>).")
def ota5t():
    f = Fig()
    m1 = f.nmos((0, 0), gate="left", name="M_1"); m2 = f.nmos((DX, 0), gate="right", name="M_2")
    f.wire(m1.g, (-1.6, m1.g[1])); f.term((-1.6, m1.g[1]), "V_{in1}", "left")
    f.wire(m2.g, (DX + 1.6, m2.g[1])); f.term((DX + 1.6, m2.g[1]), "V_{in2}", "right")
    f.wire(m1.s, (0, -2.2), (DX, -2.2), m2.s); f.dot((DX / 2, -2.2))
    m5 = f.nmos((DX / 2, -2.2), gate="left", name="M_5"); f.gnd(m5.s)
    f.wire(m5.g, (m5.g[0] - 0.8, m5.g[1])); f.text((m5.g[0] - 0.8, m5.g[1]), "V_b", "left")
    m3 = f.pmos((0, 3.0), gate="right", name="M_3"); m4 = f.pmos((DX, 3.0), gate="left", name="M_4")
    rail(f, 0, DX, 3.0); f.wire(m3.g, m4.g); f.dot((DX / 2, m3.g[1]))
    f.wire(m3.d, m1.d); f.wire(m4.d, m2.d)
    f.dot((0, 0.6)); f.wire((0, 0.6), (DX / 2, 0.6), (DX / 2, m3.g[1])); f.text((-0.2, 0.6), "X", "left", gap=0.1)
    f.dot((DX, 0.6)); f.wire((DX, 0.6), (DX + 1.4, 0.6)); f.term((DX + 1.4, 0.6), "V_{out}")
    return f
