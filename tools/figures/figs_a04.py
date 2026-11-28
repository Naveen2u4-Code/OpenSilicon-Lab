"""A04 · Digital basics for analog designers."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


def gate_in(f, g, x_end, text):
    f.wire(g, (x_end, g[1])); f.text((x_end, g[1]), text, "left" if x_end < g[0] else "right", gap=0.15)


@fig("nand_nor", ("h4", "Static CMOS gates"),
     "Transistor-level NAND2 and NOR2. NAND2: two PMOS in parallel from VDD to the output, two NMOS in series from the output to ground. NOR2: two PMOS in series, two NMOS in parallel.",
     "NAND2 (left): series NMOS, parallel PMOS. NOR2 (right): parallel NMOS, series PMOS. One network always conducts, the other never.")
def nand_nor():
    f = Fig()
    # NAND2
    pa = f.pmos((0, 3.4)); pb = f.pmos((2.8, 3.4), gate="right")
    f.wire((0, 3.4), (2.8, 3.4)); f.wire((1.4, 3.4), (1.4, 4.0)); f.vdd((1.4, 4.0)); f.dot((1.4, 3.4))
    gate_in(f, pa.g, -1.4, "A"); gate_in(f, pb.g, 4.2, "B")
    f.wire(pa.d, (0, 1.3), (2.8, 1.3), pb.d); f.dot((1.4, 1.3))
    f.wire((2.8, 1.3), (4.4, 1.3)); f.dot((2.8, 1.3)); f.term((4.4, 1.3), "Y")
    na = f.nmos((1.4, 0.8)); f.wire((1.4, 1.3), (1.4, 0.8)); gate_in(f, na.g, 0.0, "A")
    nb = f.nmos(na.s); gate_in(f, nb.g, 0.0, "B"); f.gnd(nb.s)
    f.text((1.4, -3.9), "NAND2", "center", color=NOTE, size=11)
    # NOR2
    x = 8.4
    p1 = f.pmos((x, 3.4)); f.vdd((x, 3.4)); gate_in(f, p1.g, x - 1.4, "A")
    p2 = f.pmos(p1.d); gate_in(f, p2.g, x - 1.4, "B")
    f.wire(p2.d, (x, -0.4)); f.dot((x, -0.4)); f.wire((x, -0.4), (x + 2.0, -0.4)); f.term((x + 2.0, -0.4), "Y")
    f.wire((x - 1.1, -0.4), (x + 1.1, -0.4))
    n1 = f.nmos((x - 1.1, -0.9)); n2 = f.nmos((x + 1.1, -0.9), gate="right")
    f.wire((x - 1.1, -0.4), (x - 1.1, -0.9)); f.wire((x + 1.1, -0.4), (x + 1.1, -0.9))
    gate_in(f, n1.g, x - 2.5, "A"); gate_in(f, n2.g, x + 2.5, "B")
    f.wire(n1.s, (x - 1.1, -2.9), (x + 1.1, -2.9), n2.s); f.dot((x, -2.9)); f.gnd((x, -2.9))
    f.text((x, -3.9), "NOR2", "center", color=NOTE, size=11)
    return f


def inverter(f, x=0, name=True):
    p = f.pmos((x, 3.0), name="M_p" if name else None); f.vdd((x, 3.0))
    n = f.nmos((x, 0.8), name="M_n" if name else None); f.gnd(n.s)
    f.wire(p.d, n.d); out = (x, (p.d[1] + n.d[1]) / 2); f.dot(out)
    f.wire(p.g, (x - 1.5, p.g[1]), (x - 1.5, n.g[1]), n.g); inp = (x - 1.5, out[1]); f.dot(inp)
    return inp, out


@fig("inverter", ("h4", "Switching threshold"),
     "CMOS inverter: PMOS Mp from VDD to the output, NMOS Mn from the output to ground, gates tied together as the input.",
     "The CMOS inverter. At V<sub>in</sub> = V<sub>out</sub> = V<sub>M</sub> both M<sub>n</sub> and M<sub>p</sub> are saturated and carry the same current.")
def inverter_fig():
    f = Fig()
    i, o = inverter(f)
    f.wire(i, (i[0] - 1.0, i[1])); f.term((i[0] - 1.0, i[1]), "v_{in}", "left")
    f.wire(o, (o[0] + 1.4, o[1])); f.term((o[0] + 1.4, o[1]), "v_{out}")
    return f


@fig("inverter_amp", ("h4", "Symmetric inverter"),
     "Inverter used as an amplifier: a feedback resistor RF from output to input biases it at its switching threshold; the signal is coupled in through capacitor C.",
     "Self-biased inverter amplifier: R<sub>F</sub> holds the input at V<sub>M</sub>, C couples the signal in, and the gain is about −(g<sub>mn</sub> + g<sub>mp</sub>)(r<sub>on</sub> ‖ r<sub>op</sub>).")
def inverter_amp():
    f = Fig()
    g = f.inv((0, 0))
    f.dot((0, 0)); f.cap((-2.6, 0), (0, 0), "C"); f.term((-2.6, 0), "v_{in}", "left")
    f.dot(g.o); f.wire(g.o, (g.o[0] + 1.0, 0)); f.term((g.o[0] + 1.0, 0), "v_{out}")
    f.wire((0, 0), (0, 1.4)); f.res((0, 1.4), (g.o[0], 1.4), "R_F"); f.wire((g.o[0], 1.4), g.o)
    return f


@fig("nmos_switch", ("h4", "On-resistance"),
     "NMOS sampling switch: input vin at the drain, the source drives a hold capacitor CH, gate driven by clock phi.",
     "An NMOS switch onto a hold capacitor C<sub>H</sub>. Its on-resistance depends on v<sub>in</sub> because V<sub>GS</sub> = V<sub>DD</sub> − v<sub>in</sub>.")
def nmos_switch():
    f = Fig()
    m = f.nmos_h((0, 0))
    f.wire((-1.2, 0), m.l); f.term((-1.2, 0), "v_{in}", "left")
    f.wire(m.g, (m.g[0], 1.6)); f.text((m.g[0], 1.6), "φ", "top", gap=0.15)
    f.wire(m.r, (2.8, 0)); f.dot((2.8, 0)); f.cap((2.8, 0), (2.8, -2.2), "C_H"); f.gnd((2.8, -2.2))
    f.wire((2.8, 0), (3.8, 0)); f.term((3.8, 0), "v_{out}")
    return f


@fig("tgate", ("h4", "Transmission gate"),
     "Transmission gate: an NMOS and a PMOS in parallel between the input and the output, the NMOS gate driven by phi and the PMOS gate by phi-bar.",
     "Transmission gate: NMOS and PMOS in parallel, driven by complementary clocks φ and φ̄.")
def tgate():
    f = Fig()
    p = f.pmos_h((0, 1.4), gate="up"); n = f.nmos_h((0, 0), gate="down")
    f.wire(p.l, (-0.6, 1.4), (-0.6, 0), n.l); f.wire(p.r, (2.3, 1.4), (2.3, 0), n.r)
    f.dot((-0.6, 0.7)); f.dot((2.3, 0.7))
    f.wire((-0.6, 0.7), (-1.6, 0.7)); f.term((-1.6, 0.7), "v_{in}", "left")
    f.wire((2.3, 0.7), (3.3, 0.7)); f.term((3.3, 0.7), "v_{out}")
    f.wire(p.g, (p.g[0], 2.8)); f.text((p.g[0], 2.8), r"$\overline{\phi}$", "top", gap=0.15)
    f.wire(n.g, (n.g[0], -1.4)); f.text((n.g[0], -1.4), "φ", "bottom", gap=0.15)
    return f


@fig("charge_injection", ("h4", "Settling, charge injection, feedthrough"),
     "NMOS switch onto hold capacitor CH with the gate-to-source overlap capacitance Cov drawn explicitly; at turn-off, channel charge and clock feedthrough land on CH.",
     "At turn-off, about half the channel charge flows onto C<sub>H</sub>, and the clock edge couples through C<sub>ov</sub>: ΔV ≈ q<sub>ch</sub>/(2C<sub>H</sub>) + V<sub>DD</sub>C<sub>ov</sub>/(C<sub>ov</sub> + C<sub>H</sub>).")
def charge_injection():
    f = Fig()
    m = f.nmos_h((0, 0))
    f.wire((-1.2, 0), m.l); f.term((-1.2, 0), "v_{in}", "left")
    f.wire(m.g, (m.g[0], 1.9)); f.text((m.g[0], 1.9), "φ", "top", gap=0.15)
    f.dot((m.g[0], 1.5)); f.wire((m.g[0], 1.5), (2.8, 1.5)); f.cap((2.8, 1.5), (2.8, 0), "C_{ov}")
    f.wire(m.r, (2.8, 0)); f.dot((2.8, 0)); f.cap((2.8, 0), (2.8, -2.2), "C_H"); f.gnd((2.8, -2.2))
    f.wire((2.8, 0), (3.8, 0)); f.term((3.8, 0), "v_{out}")
    f.arrow((1.6, -0.45), (2.5, -0.45), "q_{ch}/2", "bottom")
    return f


@fig("latch", ("h4", "Positive feedback"),
     "Two inverters cross-coupled: the output of each drives the input of the other, forming a latch with nodes X and Y.",
     "Cross-coupled inverters: a latch. Any difference between X and Y grows as e<sup>t/τ</sup>.")
def latch():
    f = Fig()
    a = f.inv((0, 1.0)); b = f.inv((a.o[0], -1.0), left=True)
    f.wire((-0.6, 1.0), a.i); f.wire((-0.6, 1.0), (-0.6, -1.0), b.o); f.dot((-0.6, 0)); f.text((-0.6, 0), "X", "left")
    f.wire(a.o, (a.o[0] + 0.6, 1.0), (a.o[0] + 0.6, -1.0), b.i); f.dot((a.o[0] + 0.6, 0)); f.text((a.o[0] + 0.6, 0), "Y", "right")
    return f


@fig("nonoverlap", ("h4", "Clocks for analog circuits"),
     "Non-overlapping clock generator: the clock and its inverse drive two cross-coupled NOR gates; each NOR output passes through two inverters (a delay) to give phi1 and phi2, which are fed back to the other NOR gate.",
     "Non-overlapping clock generator: cross-coupled NOR gates with delay chains. φ<sub>1</sub> rises only after φ<sub>2</sub> has fallen, and vice versa.")
def nonoverlap():
    f = Fig()
    n1 = f.nor2((0, 2.0)); n2 = f.nor2((0, -2.0))
    # clock in: straight to NOR1 upper input, inverted to NOR2 lower input
    f.term((-4.2, 2.25), "CLK", "left"); f.wire((-4.2, 2.25), n1.a); f.dot((-3.4, 2.25))
    f.wire((-3.4, 2.25), (-3.4, -1.75)); i0 = f.inv((-3.4, -1.75)); f.wire(i0.o, (-0.9, -1.75), (-0.9, -2.25), n2.b)
    # delay chains
    d1 = f.inv(n1.o); d2 = f.inv(d1.o); e1 = f.inv(n2.o); e2 = f.inv(e1.o)
    f.wire(d2.o, (d2.o[0] + 1.2, 2.0)); f.term((d2.o[0] + 1.2, 2.0), "φ_1")
    f.wire(e2.o, (e2.o[0] + 1.2, -2.0)); f.term((e2.o[0] + 1.2, -2.0), "φ_2")
    # cross feedback: phi1 -> NOR2 upper input, phi2 -> NOR1 lower input
    x1, x2 = d2.o[0] + 0.5, e2.o[0] + 0.8
    f.dot((x1, 2.0)); f.wire((x1, 2.0), (x1, 0.5), (-0.5, 0.5), (-0.5, -1.75), n2.a)
    f.dot((x2, -2.0)); f.wire((x2, -2.0), (x2, -0.5), (-1.3, -0.5), (-1.3, 1.75), n1.b)
    return f
