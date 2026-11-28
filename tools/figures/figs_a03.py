"""A03 · Op-amps and their specifications."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


def out_term(f, op, x_end=5.0):
    f.wire(op.out, (x_end, 0)); f.term((x_end, 0), "v_{out}")


def inverting(f, r_in, fb, in_label="v_{in}"):
    """Inverting configuration: op-amp at origin (- on top). r_in(p, q) and fb(p, q) draw the two elements."""
    op = f.opamp((0, 0))
    f.wire(op.ni, (-0.6, op.ni[1])); f.gnd((-0.6, op.ni[1]))
    n = (-0.8, op.inv[1])
    f.wire(op.inv, n); f.dot(n)
    r_in((-3.4, n[1]), n); f.term((-3.4, n[1]), in_label, "left")
    f.wire(n, (-0.8, 2.0)); fb((-0.8, 2.0), (4.2, 2.0)); f.wire((4.2, 2.0), (4.2, 0)); f.dot((4.2, 0))
    out_term(f, op)
    return op


@fig("opamp_model", ("h4", "What an op-amp is"),
     "Op-amp symbol with non-inverting input vin+, inverting input vin- and output vout, next to its model: open inputs and a voltage-controlled source A0 times the input difference driving the output.",
     "The op-amp and its simplest model: v<sub>out</sub> = A<sub>0</sub>(v<sub>in+</sub> − v<sub>in−</sub>), with no input current.")
def opamp_model():
    f = Fig()
    op = f.opamp((0, 0), flip=True)
    f.wire(op.ni, (-1.0, op.ni[1])); f.term((-1.0, op.ni[1]), "v_{in+}", "left")
    f.wire(op.inv, (-1.0, op.inv[1])); f.term((-1.0, op.inv[1]), "v_{in-}", "left")
    f.wire(op.out, (4.3, 0)); f.term((4.3, 0), "v_{out}")
    f.text((6.4, 0), "=", "center", size=18)
    x = 8.4
    f.term((x, 0.9), "v_{in+}", "left"); f.term((x, -0.9), "v_{in-}", "left")
    f.text((x + 0.25, 0), "R_{in} = ∞", "right", gap=0, color=NOTE, size=11)
    f.cvsrc((x + 3.4, -1.6), (x + 3.4, 1.0), "A_0(v_{in+} - v_{in-})")
    f.wire((x + 3.4, 1.0), (x + 3.4, 1.6), (x + 5.0, 1.6)); f.term((x + 5.0, 1.6), "v_{out}")
    f.gnd((x + 3.4, -1.6))
    return f


@fig("noninverting", ("h4", "Non-inverting amplifier"),
     "Non-inverting amplifier: input at the + terminal; R1 from the output back to the - terminal and R2 from the - terminal to ground.",
     "Non-inverting amplifier: K = R<sub>2</sub>/(R<sub>1</sub> + R<sub>2</sub>), gain 1 + R<sub>1</sub>/R<sub>2</sub>.")
def noninverting():
    f = Fig()
    op = f.opamp((0, 0), flip=True)
    f.wire(op.ni, (-1.6, op.ni[1])); f.term((-1.6, op.ni[1]), "v_{in}", "left")
    n = (-0.8, op.inv[1])
    f.wire(op.inv, n); f.wire(n, (-0.8, -2.0)); f.dot((-0.8, -2.0))
    f.res((-0.8, -2.0), (4.2, -2.0), "R_1", "bottom"); f.wire((4.2, -2.0), (4.2, 0)); f.dot((4.2, 0))
    f.res((-0.8, -2.0), (-0.8, -4.4), "R_2", "left"); f.gnd((-0.8, -4.4))
    out_term(f, op)
    return f


@fig("inverting", ("h4", "Inverting amplifier"),
     "Inverting amplifier: input through R2 to the - terminal, R1 from the - terminal to the output, + terminal grounded.",
     "Inverting amplifier: the − input is a virtual ground, gain −R<sub>1</sub>/R<sub>2</sub>.")
def inverting_fig():
    f = Fig()
    inverting(f, lambda p, q: f.res(p, q, "R_2"), lambda p, q: f.res(p, q, "R_1"))
    return f


@fig("integrator", ("h4", "Integrator"),
     "Integrator: input through R to the - terminal, capacitor C1 from the - terminal to the output.",
     "Integrator: the input current v<sub>in</sub>/R charges C<sub>1</sub>, so v<sub>out</sub> = −(1/RC<sub>1</sub>)∫v<sub>in</sub>dt.")
def integrator():
    f = Fig()
    inverting(f, lambda p, q: f.res(p, q, "R"), lambda p, q: f.cap(p, q, "C_1"))
    return f


@fig("differentiator", ("h4", "Differentiator"),
     "Differentiator: input through capacitor C to the - terminal, resistor R from the - terminal to the output.",
     "Differentiator: C at the input and R in the feedback, v<sub>out</sub> = −RC dv<sub>in</sub>/dt.")
def differentiator():
    f = Fig()
    inverting(f, lambda p, q: f.cap(p, q, "C"), lambda p, q: f.res(p, q, "R"))
    return f


@fig("summing", ("h4", "Summing amplifier"),
     "Summing amplifier: three inputs v1, v2, v3 through R1, R2, R3 into the - terminal, feedback resistor RF to the output.",
     "Summing amplifier: v<sub>out</sub> = −R<sub>F</sub>(v<sub>1</sub>/R<sub>1</sub> + v<sub>2</sub>/R<sub>2</sub> + v<sub>3</sub>/R<sub>3</sub>).")
def summing():
    f = Fig()
    op = f.opamp((0, 0))
    f.wire(op.ni, (-0.6, op.ni[1])); f.gnd((-0.6, op.ni[1]))
    y3 = op.inv[1]
    f.wire(op.inv, (-0.8, y3)); f.wire((-0.8, y3), (-0.8, 4.2))
    for i, y in enumerate((3.2, 1.9, y3)):
        f.res((-3.6, y), (-0.8, y), "R_%d" % (i + 1)); f.term((-3.6, y), "v_%d" % (i + 1), "left"); f.dot((-0.8, y))
    f.res((-0.8, 4.2), (4.2, 4.2), "R_F"); f.wire((4.2, 4.2), (4.2, 0)); f.dot((4.2, 0))
    out_term(f, op)
    return f


@fig("precision_rect", ("h4", "Precision rectifier"),
     "Precision rectifier: input at the + terminal, op-amp output through diode D to the output node, output node fed back to the - terminal, load RL to ground.",
     "Precision rectifier: the diode sits inside the feedback loop, so its 0.7 V drop is divided by A<sub>0</sub>.")
def precision_rect():
    f = Fig()
    op = f.opamp((0, 0), flip=True)
    f.wire(op.ni, (-1.6, op.ni[1])); f.term((-1.6, op.ni[1]), "v_{in}", "left")
    f.diode(op.out, (5.4, 0), "D"); f.dot((5.4, 0))
    f.wire((5.4, 0), (6.6, 0)); f.dot((6.6, 0)); f.res((6.6, 0), (6.6, -2.6), "R_L"); f.gnd((6.6, -2.6))
    f.wire((6.6, 0), (7.6, 0)); f.term((7.6, 0), "v_{out}")
    f.wire((5.4, 0), (5.4, -1.8), (-0.8, -1.8), (-0.8, op.inv[1]), op.inv)
    return f


@fig("log_amp", ("h4", "Logarithmic amplifier"),
     "Logarithmic amplifier: input through R to the - terminal, a diode from the - terminal to the output as the feedback element.",
     "Log amplifier: the diode in the feedback gives v<sub>out</sub> = −V<sub>T</sub> ln(v<sub>in</sub>/(R I<sub>S</sub>)).")
def log_amp():
    f = Fig()
    inverting(f, lambda p, q: f.res(p, q, "R"), lambda p, q: f.diode(p, q, "D"))
    return f


@fig("dc_errors", ("h4", "DC errors"),
     "Non-inverting amplifier with its + input grounded through an offset voltage source VOS, feedback resistors R1 and R2.",
     "Input offset as a source V<sub>OS</sub> in series with the input: the output error is (1 + R<sub>1</sub>/R<sub>2</sub>)V<sub>OS</sub>.")
def dc_errors():
    f = Fig()
    op = f.opamp((0, 0), flip=True)
    f.wire(op.ni, (-1.0, op.ni[1])); f.vsrc((-1.0, -1.6), (-1.0, op.ni[1]), "V_{OS}", "left"); f.gnd((-1.0, -1.6))
    n = (-0.3, op.inv[1])
    f.wire(op.inv, n); f.wire(n, (-0.3, -2.4)); f.dot((-0.3, -2.4))
    f.res((-0.3, -2.4), (4.2, -2.4), "R_1", "bottom"); f.wire((4.2, -2.4), (4.2, 0)); f.dot((4.2, 0))
    f.res((-0.3, -2.4), (-0.3, -4.6), "R_2"); f.gnd((-0.3, -4.6))
    out_term(f, op)
    return f
