"""A08 · Frequency response and noise."""
from schem import Fig, registry, NOTE, INK

FIGS, fig = registry()


def cs_with_caps(f, cgd=True, cgs=True, cl=True, rs=True, gate_node=(-1.8, None)):
    """Transistor-level CS stage: vin -> RS -> gate node G, CGS to ground, CGD to the output, RD, CL."""
    m = f.nmos((0, 0), name="M_1"); f.gnd(m.s)
    gx = gate_node[0]; g = (gx, m.g[1])
    f.wire(m.g, g); f.dot(g)
    if rs:
        f.res((gx - 3.2, g[1]), g, "R_S", "bottom"); f.term((gx - 3.2, g[1]), "v_{in}", "left")
    if cgs:
        f.cap(g, (gx, g[1] - 2.0), "C_{GS}", "left"); f.gnd((gx, g[1] - 2.0))
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2)); f.wire(m.d, (0, 0.6)); f.dot((0, 0.6))
    if cgd:
        f.cap(g, (gx, 0.6), "C_{GD}", "left"); f.wire((gx, 0.6), (0, 0.6))
    f.wire((0, 0.6), (2.6, 0.6)); f.term((2.6, 0.6), "v_{out}")
    if cl:
        f.dot((1.5, 0.6)); f.cap((1.5, 0.6), (1.5, -1.4), "C_L"); f.gnd((1.5, -1.4))
    return m, g


@fig("one_pole_per_node", ("h4", "One pole per node"),
     "Common-source stage driven through a source resistance RS, with the total capacitance Cin at the gate node and CL at the output node.",
     "One pole per node: the gate node gives ω<sub>in</sub> ≈ 1/(R<sub>S</sub>C<sub>in</sub>), the output node ω<sub>out</sub> ≈ 1/((R<sub>D</sub> ‖ r<sub>o</sub>)C<sub>L</sub>).")
def one_pole_per_node():
    f = Fig()
    m = f.nmos((0, 0), name="M_1"); f.gnd(m.s)
    g = (-1.8, m.g[1]); f.wire(m.g, g); f.dot(g)
    f.res((-4.4, g[1]), g, "R_S"); f.term((-4.4, g[1]), "v_{in}", "left")
    f.cap(g, (g[0], g[1] - 2.0), "C_{in}", "left"); f.gnd((g[0], g[1] - 2.0))
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2)); f.wire(m.d, (0, 0.6)); f.dot((0, 0.6))
    f.wire((0, 0.6), (2.6, 0.6)); f.term((2.6, 0.6), "v_{out}")
    f.dot((1.5, 0.6)); f.cap((1.5, 0.6), (1.5, -1.4), "C_L"); f.gnd((1.5, -1.4))
    return f


@fig("miller", ("h4", "Miller's theorem"),
     "Miller's theorem: an impedance Z bridging nodes X and Y of an amplifier with gain Av is equivalent to Z over one minus Av from X to ground and Z over one minus one over Av from Y to ground.",
     "Miller's theorem: Z between X and Y (V<sub>Y</sub> = A<sub>v</sub>V<sub>X</sub>) splits into Z/(1 − A<sub>v</sub>) at X and Z/(1 − 1/A<sub>v</sub>) at Y.")
def miller():
    f = Fig()
    a = f.amp((0, 0), "A_v"); X, Y = (-0.8, 0), (a.o[0] + 0.8, 0)
    f.wire((-1.8, 0), (0, 0)); f.wire(a.o, (Y[0] + 1.0, 0)); f.dot(X); f.dot(Y)
    f.text((X[0], 0), "X", "bottom", gap=0.3); f.text((Y[0], 0), "Y", "bottom", gap=0.3)
    f.wire(X, (X[0], 1.7)); f.imp((X[0], 1.7), (Y[0], 1.7), "Z"); f.wire((Y[0], 1.7), Y)
    f.text((Y[0] + 1.9, 0), "⇒", "center", size=18)
    x = Y[0] + 4.2
    b = f.amp((x, 0), "A_v"); X2, Y2 = (x - 0.8, 0), (b.o[0] + 0.8, 0)
    f.wire((X2[0] - 1.0, 0), (x, 0)); f.wire(b.o, (Y2[0] + 1.0, 0)); f.dot(X2); f.dot(Y2)
    f.imp(X2, (X2[0], -2.4), r"$\frac{Z}{1-A_v}$", "left"); f.gnd((X2[0], -2.4))
    f.imp(Y2, (Y2[0], -2.4), r"$\frac{Z}{1-1/A_v}$"); f.gnd((Y2[0], -2.4))
    return f


@fig("mos_caps", ("h4", "Capacitances"),
     "NMOS transistor with its four capacitances drawn explicitly: CGS from gate to source, CGD from gate to drain, CDB from drain to bulk and CSB from source to bulk.",
     "The MOSFET's capacitances: C<sub>GS</sub>, C<sub>GD</sub> (mostly overlap), and the junction capacitances C<sub>DB</sub> and C<sub>SB</sub> to the bulk.")
def mos_caps():
    f = Fig()
    m = f.nmos((0, 0), name="M_1")
    g = (-1.8, m.g[1]); f.wire(m.g, g); f.dot(g); f.wire(g, (-2.8, g[1])); f.term((-2.8, g[1]), "G", "left")
    f.wire(m.d, (0, 0.8)); f.dot((0, 0.8)); f.wire((0, 0.8), (0, 1.5)); f.term((0, 1.5), "D", "top")
    f.cap(g, (g[0], 0.8), "C_{GD}", "left"); f.wire((g[0], 0.8), (0, 0.8))
    f.wire(m.s, (0, -2.6)); f.dot((0, -2.6))
    f.cap(g, (g[0], -2.6), "C_{GS}", "left"); f.wire((g[0], -2.6), (0, -2.6))
    f.wire((0, 0.8), (1.6, 0.8)); f.cap((1.6, 0.8), (1.6, -1.0), "C_{DB}"); f.gnd((1.6, -1.0))
    f.cap((0, -2.6), (0, -4.4), "C_{SB}"); f.gnd((0, -4.4))
    f.wire((0, -2.6), (1.6, -2.6)); f.term((1.6, -2.6), "S")
    f.text((2.3, -1.2), "bulk", "right", gap=0, color=NOTE, size=11)
    return f


@fig("hybrid_pi_hf", ("h4", "Bipolar model"),
     "High-frequency hybrid-pi model: r-pi and C-pi between base and emitter, C-mu from base to collector, a controlled source gm v-pi and ro from collector to emitter, and CCS from collector to the substrate.",
     "The high-frequency bipolar model: C<sub>π</sub> and C<sub>μ</sub> play the roles of C<sub>GS</sub> and C<sub>GD</sub>; C<sub>CS</sub> goes to the substrate.")
def hybrid_pi_hf():
    f = Fig()
    f.term((-2.2, 2.6), "B", "left"); f.wire((-2.2, 2.6), (1.0, 2.6))
    f.res((-0.8, 2.6), (-0.8, 0), "r_π", "left"); f.cap((1.0, 2.6), (1.0, 0), "C_π")
    f.text((0.1, 1.3), "v_π", "center"); f.text((0.1, 2.0), "+", "center"); f.text((0.1, 0.6), "−", "center")
    f.cisrc((3.4, 2.6), (3.4, 0), "g_m v_π"); f.res((6.2, 2.6), (6.2, 0), "r_o")
    f.wire((3.4, 2.6), (7.8, 2.6)); f.dot((6.2, 2.6)); f.dot((7.8, 2.6)); f.term((8.8, 2.6), "C"); f.wire((7.8, 2.6), (8.8, 2.6))
    f.cap((7.8, 2.6), (7.8, 0.8), "C_{CS}"); f.gnd((7.8, 0.8))
    f.wire((-0.8, 2.6), (-0.8, 3.9)); f.cap((-0.8, 3.9), (7.8, 3.9), "C_μ"); f.wire((7.8, 3.9), (7.8, 2.6))
    f.dot((-0.8, 2.6)); f.dot((1.0, 2.6))
    f.wire((-2.2, 0), (6.2, 0)); f.term((-2.2, 0), "E", "left")
    for x in (-0.8, 1.0, 3.4):
        f.dot((x, 0))
    return f


@fig("cs_hf", ("h4", "Miller estimate"),
     "Common-source stage for high-frequency analysis: input through RS to the gate, CGS from gate to ground, CGD from gate to the output, drain resistor RD and load CL.",
     "The CS stage at high frequency: C<sub>GD</sub> bridges the input and the inverting output, so Miller multiplies it by (1 + g<sub>m</sub>R<sub>D</sub>).")
def cs_hf():
    f = Fig(); cs_with_caps(f); return f


@fig("cs_ss_hf", ("h4", "Exact result"),
     "Small-signal model of the CS stage: source vin through RS to node X, CGS from X to ground, CGD from X to the output, controlled source gm vX, RD and CL at the output.",
     "The small-signal model behind the exact result: two nodes, two poles, and a zero at +g<sub>m</sub>/C<sub>GD</sub> from the path through C<sub>GD</sub>.")
def cs_ss_hf():
    f = Fig()
    f.term((-2.8, 2.6), "v_{in}", "left"); f.res((-2.8, 2.6), (0, 2.6), "R_S"); f.dot((0, 2.6)); f.text((0, 2.6), "X", "top", gap=0.3)
    f.cap((0, 2.6), (0, 0), "C_{GS}", "left")
    f.cap((0, 2.6), (3.6, 2.6), "C_{GD}"); f.dot((3.6, 2.6))
    f.cisrc((3.6, 2.6), (3.6, 0), "g_m v_X"); f.res((6.4, 2.6), (6.4, 0), "R_D")
    f.cap((8.2, 2.6), (8.2, 0), "C_L"); f.wire((3.6, 2.6), (9.4, 2.6)); f.term((9.4, 2.6), "v_{out}")
    f.dot((6.4, 2.6)); f.dot((8.2, 2.6))
    f.wire((0, 0), (8.2, 0)); f.dot((3.6, 0)); f.dot((6.4, 0)); f.gnd((1.8, 0)); f.dot((1.8, 0))
    return f


@fig("cg_hf", ("h4", "Common gate"),
     "Common-gate stage at high frequency: input through RS into the source, capacitance CS from the source to ground, gate grounded, RD and CL at the output.",
     "The CG stage: no capacitor bridges input and output, and the input node sees only 1/g<sub>m</sub>.")
def cg_hf():
    f = Fig()
    m = f.nmos((0, 0), name="M_1"); f.wire(m.g, (-1.2, m.g[1])); f.gnd((-1.2, m.g[1]))
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2)); f.wire(m.d, (0, 0.6)); f.dot((0, 0.6))
    f.wire((0, 0.6), (2.6, 0.6)); f.term((2.6, 0.6), "v_{out}"); f.dot((1.5, 0.6)); f.cap((1.5, 0.6), (1.5, -1.4), "C_L"); f.gnd((1.5, -1.4))
    f.wire(m.s, (0, -2.6)); f.dot((0, -2.6)); f.cap((0, -2.6), (0, -4.4), "C_S"); f.gnd((0, -4.4))
    f.res((-2.8, -2.6), (0, -2.6), "R_S"); f.term((-2.8, -2.6), "v_{in}", "left")
    return f


@fig("sf_hf", ("h4", "Source follower"),
     "Source follower at high frequency: input through RS to the gate, CGS from gate to the output at the source, a bias current source and load capacitance CL at the output.",
     "The source follower: C<sub>GS</sub> links input and output, but with a gain near +1 Miller makes it look small, (1 − A<sub>v</sub>)C<sub>GS</sub>.")
def sf_hf():
    f = Fig()
    m = f.nmos((0, 0), name="M_1"); f.wire(m.d, (0, 0.9)); f.vdd((0, 0.9))
    g = (-1.8, m.g[1]); f.wire(m.g, g); f.dot(g)
    f.res((-4.4, g[1]), g, "R_S"); f.term((-4.4, g[1]), "v_{in}", "left")
    f.wire(m.s, (0, -2.6)); f.dot((0, -2.6)); f.cap(g, (g[0], -2.6), "C_{GS}", "left"); f.wire((g[0], -2.6), (0, -2.6))
    f.isrc((0, -2.6), (0, -4.8), "I_1", "left"); f.gnd((0, -4.8))
    f.wire((0, -2.6), (3.2, -2.6)); f.term((3.2, -2.6), "v_{out}"); f.dot((2.0, -2.6)); f.cap((2.0, -2.6), (2.0, -4.4), "C_L"); f.gnd((2.0, -4.4))
    return f


@fig("cascode_hf", ("h4", "Cascode"),
     "Cascode at high frequency: input through RS to M1's gate, CGD1 from that gate to node X between M1 and M2, capacitance CX at X, M2's gate at Vb, and RD with CL at the output.",
     "The cascode: M<sub>1</sub>'s drain (node X) sees only 1/g<sub>m2</sub>, so C<sub>GD1</sub> is multiplied by about 2 instead of the full gain.")
def cascode_hf():
    f = Fig()
    m1 = f.nmos((0, -2.4), name="M_1"); f.gnd(m1.s)
    g = (-1.8, m1.g[1]); f.wire(m1.g, g); f.dot(g)
    f.res((-4.4, g[1]), g, "R_S"); f.term((-4.4, g[1]), "v_{in}", "left")
    m2 = f.nmos((0, 0), name="M_2"); f.wire(m2.s, m1.d); f.dot((0, -2.0)); f.text((0.15, -1.95), "X", "right", gap=0.15)
    f.cap(g, (g[0], -2.0), "C_{GD1}", "left"); f.wire((g[0], -2.0), (0, -2.0))
    f.wire((0, -2.0), (1.5, -2.0)); f.cap((1.5, -2.0), (1.5, -3.8), "C_X"); f.gnd((1.5, -3.8))
    f.wire(m2.g, (-1.3, m2.g[1])); f.text((-1.3, m2.g[1]), "V_b", "left")
    f.res((0, 3.2), (0, 0.6), "R_D"); f.vdd((0, 3.2)); f.wire(m2.d, (0, 0.6)); f.dot((0, 0.6))
    f.wire((0, 0.6), (3.2, 0.6)); f.term((3.2, 0.6), "v_{out}"); f.dot((2.2, 0.6)); f.cap((2.2, 0.6), (2.2, -1.2), "C_L"); f.gnd((2.2, -1.2))
    return f


@fig("thermal_noise", ("h4", "Thermal noise"),
     "Noise models: a resistor R in series with a noise voltage source of mean-square 4kTR per hertz; a MOSFET with a noise current source of 4kT gamma gm per hertz from drain to source.",
     "Thermal-noise models: a resistor as a noiseless R plus a source <span style='text-decoration:overline'>v<sub>n</sub><sup>2</sup></span> = 4kTR, and a MOSFET with a drain current source <span style='text-decoration:overline'>i<sub>n</sub><sup>2</sup></span> = 4kTγg<sub>m</sub>.")
def thermal_noise():
    f = Fig()
    f.term((0, 2.8)); f.res((0, 2.8), (0, 0.8), "R", "left"); f.vsrc((0, -1.6), (0, 0.8), r"$\overline{v_n^2} = 4kTR$"); f.term((0, -1.6))
    x = 6.0
    m = f.nmos((x, 0.6), name="M_1")
    f.wire(m.d, (x, 1.4)); f.dot((x, 1.4)); f.wire((x, 1.4), (x, 2.2)); f.term((x, 2.2), "D", "top")
    f.wire(m.s, (x, -1.9)); f.dot((x, -1.9)); f.wire((x, -1.9), (x, -2.4)); f.term((x, -2.4), "S", "bottom")
    f.wire((x, 1.4), (x + 1.8, 1.4)); f.isrc((x + 1.8, 1.4), (x + 1.8, -1.9), r"$\overline{i_n^2} = 4kT\gamma g_m$"); f.wire((x + 1.8, -1.9), (x, -1.9))
    f.wire(m.g, (m.g[0] - 0.8, m.g[1])); f.term((m.g[0] - 0.8, m.g[1]), "G", "left")
    return f


@fig("flicker_noise", ("h4", "Flicker (1/f) noise"),
     "Flicker noise modelled as a noise voltage source in series with the gate of a MOSFET, with mean-square value K over Cox W L f.",
     "Flicker noise as a gate-referred source <span style='text-decoration:overline'>v<sub>n</sub><sup>2</sup></span> = K/(C<sub>ox</sub>WL·f): bigger devices are quieter.")
def flicker_noise():
    f = Fig()
    m = f.nmos((0, 0), name="M_1"); f.gnd(m.s); f.wire(m.d, (0, 0.9)); f.term((0, 0.9), "D", "top")
    f.vsrc((-3.4, m.g[1]), m.g, r"$\overline{v_n^2} = \frac{K}{C_{ox}WLf}$", "top"); f.term((-3.4, m.g[1]), "G", "left")
    return f


@fig("input_referred", ("h4", "Input-referred noise"),
     "A noisy amplifier is equivalent to a noiseless amplifier with a single noise voltage source at its input.",
     "Input-referred noise: divide the output noise by the gain and put it back at the input as one source <span style='text-decoration:overline'>v<sub>n,in</sub><sup>2</sup></span>.")
def input_referred():
    f = Fig()
    a = f.amp((0, 0), "A"); f.wire((-1.0, 0), (0, 0)); f.term((-1.0, 0), "v_{in}", "left"); f.wire(a.o, (a.o[0] + 0.8, 0)); f.term((a.o[0] + 0.8, 0), "v_{out}")
    f.text(((a.o[0]) / 2, -1.3), "noisy", "center", color=NOTE, size=11)
    x = a.o[0] + 2.4
    f.text((x, 0), "=", "center", size=18)
    x += 1.4
    f.term((x, 0), "v_{in}", "left"); f.vsrc((x, 0), (x + 2.2, 0), r"$\overline{v_{n,in}^2}$", "top")
    b = f.amp((x + 2.2, 0), "A"); f.wire(b.o, (b.o[0] + 0.8, 0)); f.term((b.o[0] + 0.8, 0), "v_{out}")
    f.text(((x + 2.2 + b.o[0]) / 2, -1.3), "noiseless", "center", color=NOTE, size=11)
    return f
