"""A01 · Circuit analysis."""
from schem import Fig, registry

FIGS, fig = registry()


@fig("ideal_sources", ("h4", "Ideal sources"),
     "An ideal voltage source Vs driving a load RL, and an ideal current source Is driving a load RL.",
     "An ideal voltage source V<sub>s</sub> and an ideal current source I<sub>s</sub>, each driving a load R<sub>L</sub>.")
def ideal_sources():
    f = Fig()
    f.vsrc((0, 0), (0, 2.4), "V_s", "left"); f.wire((0, 2.4), (2.4, 2.4)); f.res((2.4, 2.4), (2.4, 0), "R_L"); f.wire((2.4, 0), (0, 0))
    x = 5.6
    f.isrc((x, 0), (x, 2.4), "I_s", "left"); f.wire((x, 2.4), (x + 2.4, 2.4)); f.res((x + 2.4, 2.4), (x + 2.4, 0), "R_L"); f.wire((x + 2.4, 0), (x, 0))
    return f


@fig("source_transform", ("h4", "Real sources and source transformation"),
     "A voltage source Vs in series with Rs, equivalent at terminals a and b to a current source Is in parallel with Rp.",
     "Source transformation: V<sub>s</sub> in series with R<sub>s</sub> equals I<sub>s</sub> = V<sub>s</sub>/R<sub>s</sub> in parallel with R<sub>p</sub> = R<sub>s</sub>.")
def source_transform():
    f = Fig()
    f.vsrc((0, 0), (0, 2.4), "V_s", "left"); f.res((0, 2.4), (2.6, 2.4), "R_s")
    f.wire((2.6, 2.4), (3.2, 2.4)); f.term((3.2, 2.4), "a"); f.wire((0, 0), (3.2, 0)); f.term((3.2, 0), "b")
    f.text((4.6, 1.2), "⇔", "center", size=18)
    x = 6.6
    f.isrc((x, 0), (x, 2.4), "I_s", "left"); f.wire((x, 2.4), (x + 2.8, 2.4)); f.dot((x + 1.5, 2.4))
    f.res((x + 1.5, 2.4), (x + 1.5, 0), "R_p"); f.dot((x + 1.5, 0)); f.wire((x, 0), (x + 2.8, 0))
    f.term((x + 2.8, 2.4), "a"); f.term((x + 2.8, 0), "b")
    return f


@fig("max_power", ("h4", "Maximum power transfer"),
     "A source Vs with internal resistance Rs driving a load resistor RL.",
     "A source V<sub>s</sub>, R<sub>s</sub> driving a load R<sub>L</sub>: P<sub>L</sub> is largest when R<sub>L</sub> = R<sub>s</sub>.")
def max_power():
    f = Fig()
    f.vsrc((0, 0), (0, 2.4), "V_s", "left"); f.res((0, 2.4), (2.8, 2.4), "R_s")
    f.res((2.8, 2.4), (2.8, 0), "R_L"); f.wire((2.8, 0), (0, 0))
    f.arrow((0.9, 1.7), (1.9, 1.7), "i", "bottom")
    return f


@fig("kcl", ("h4", "Kirchhoff's current law"),
     "A node with four branches; currents i1 and i2 flow in, i3 and i4 flow out.",
     "KCL at a node: i<sub>1</sub> + i<sub>2</sub> = i<sub>3</sub> + i<sub>4</sub>.")
def kcl():
    f = Fig()
    f.res((-3.0, 0), (0, 0), "R_1", "top"); f.res((0, 3.0), (0, 0), "R_2", "left")
    f.res((0, 0), (3.0, 0), "R_3", "top"); f.res((0, 0), (0, -3.0), "R_4", "left"); f.dot((0, 0))
    f.arrow((-2.3, -0.5), (-0.9, -0.5), "i_1", "bottom")
    f.arrow((0.5, 2.3), (0.5, 0.9), "i_2", "right")
    f.arrow((0.9, -0.5), (2.3, -0.5), "i_3", "bottom")
    f.arrow((0.5, -0.9), (0.5, -2.3), "i_4", "right")
    return f


@fig("kvl", ("h4", "Kirchhoff's voltage law"),
     "A loop with source Vs and resistors R1 and R2; the voltage drops v1 and v2 add up to Vs.",
     "KVL round the loop: V<sub>s</sub> − v<sub>1</sub> − v<sub>2</sub> = 0.")
def kvl():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_s", "left"); f.res((0, 2.6), (3.0, 2.6), "R_1")
    f.res((3.0, 2.6), (3.0, 0), "R_2"); f.wire((3.0, 0), (0, 0))
    f.text((1.5, 2.6), r"$+\;\;v_1\;\;-$", "bottom", gap=0.5)
    f.text((2.55, 1.9), "+", "center"); f.text((2.55, 0.7), "−", "center"); f.text((2.45, 1.3), "v_2", "left", gap=0)
    f.arrow((2.0, -0.45), (1.0, -0.45), "i", "bottom")
    return f


@fig("nodal", ("h4", "Nodal analysis (what SPICE does)"),
     "A circuit with a source Vs, resistors R1 to R4 and a current source Is, with two node voltages v1 and v2 measured from ground.",
     "Nodal analysis: name the node voltages v<sub>1</sub>, v<sub>2</sub> against ground and write KCL at each node.")
def nodal():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_s", "left"); f.res((0, 2.6), (2.8, 2.6), "R_1")
    f.dot((2.8, 2.6)); f.text((2.8, 2.6), "v_1", "top", gap=0.3)
    f.res((2.8, 2.6), (2.8, 0), "R_2"); f.res((2.8, 2.6), (5.6, 2.6), "R_3")
    f.dot((5.6, 2.6)); f.text((5.6, 2.6), "v_2", "top", gap=0.3)
    f.res((5.6, 2.6), (5.6, 0), "R_4"); f.wire((5.6, 2.6), (7.6, 2.6)); f.isrc((7.6, 0), (7.6, 2.6), "I_s")
    f.wire((0, 0), (7.6, 0)); f.dot((2.8, 0)); f.dot((5.6, 0)); f.gnd((4.2, 0)); f.dot((4.2, 0))
    return f


@fig("superposition", ("h4", "Superposition"),
     "Two sources, voltage source V1 and current source I1, both driving node vx through R1 and R2.",
     "Superposition: find v<sub>x</sub> with V<sub>1</sub> alone (I<sub>1</sub> open), then with I<sub>1</sub> alone (V<sub>1</sub> shorted), and add.")
def superposition():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_1", "left"); f.res((0, 2.6), (2.8, 2.6), "R_1")
    f.dot((2.8, 2.6)); f.text((2.8, 2.6), "v_x", "top", gap=0.3)
    f.res((2.8, 2.6), (2.8, 0), "R_2"); f.wire((2.8, 2.6), (5.0, 2.6)); f.isrc((5.0, 0), (5.0, 2.6), "I_1")
    f.wire((0, 0), (5.0, 0)); f.dot((2.8, 0)); f.gnd((2.8, 0))
    return f


@fig("thevenin", ("h4", "Thevenin and Norton"),
     "A linear network seen from terminals a and b, equivalent to a Thevenin source Vth in series with Rth, or a Norton source IN in parallel with RN.",
     "Any linear network seen from two terminals: a Thevenin equivalent (V<sub>th</sub>, R<sub>th</sub>) or a Norton equivalent (I<sub>N</sub>, R<sub>N</sub>).")
def thevenin():
    f = Fig()
    b = f.box((0, 1.3), 2.6, 2.6, "linear\nnetwork")
    f.wire((1.3, 2.2), (2.3, 2.2)); f.term((2.3, 2.2), "a"); f.wire((1.3, 0.4), (2.3, 0.4)); f.term((2.3, 0.4), "b")
    f.text((3.1, 1.3), "=", "center", size=18)
    x = 5.6
    f.vsrc((x, 0.4), (x, 2.2), "V_{th}", "left"); f.res((x, 2.2), (x + 2.4, 2.2), "R_{th}")
    f.term((x + 2.4, 2.2), "a"); f.wire((x, 0.4), (x + 2.4, 0.4)); f.term((x + 2.4, 0.4), "b")
    f.text((x + 3.1, 1.3), "=", "center", size=18)
    x = x + 5.6
    f.isrc((x, 0.4), (x, 2.2), "I_N", "left"); f.wire((x, 2.2), (x + 2.6, 2.2)); f.dot((x + 1.4, 2.2))
    f.res((x + 1.4, 2.2), (x + 1.4, 0.4), "R_N"); f.dot((x + 1.4, 0.4)); f.wire((x, 0.4), (x + 2.6, 0.4))
    f.term((x + 2.6, 2.2), "a"); f.term((x + 2.6, 0.4), "b")
    return f


@fig("rc_rl", ("h4", "One energy store: one exponential"),
     "Left: a step source Vin driving R in series with C, output across C. Right: the same source driving R in series with an inductor L carrying current iL.",
     "The two first-order circuits: RC (τ = RC, output across C) and RL (τ = L/R).")
def rc_rl():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_{in}", "left"); f.res((0, 2.6), (2.6, 2.6), "R"); f.dot((2.6, 2.6))
    f.cap((2.6, 2.6), (2.6, 0), "C"); f.wire((2.6, 2.6), (3.8, 2.6)); f.term((3.8, 2.6), "v_{out}")
    f.wire((0, 0), (3.8, 0)); f.dot((2.6, 0)); f.gnd((1.3, 0)); f.dot((1.3, 0))
    x = 7.2
    f.vsrc((x, 0), (x, 2.6), "V_{in}", "left"); f.res((x, 2.6), (x + 2.6, 2.6), "R")
    f.ind((x + 2.6, 2.6), (x + 2.6, 0), "L", "left"); f.wire((x + 2.6, 0), (x, 0)); f.gnd((x + 1.3, 0)); f.dot((x + 1.3, 0))
    f.arrow((x + 3.4, 1.9), (x + 3.4, 0.7), "i_L", "right")
    return f


@fig("rlc", ("h4", "Two energy stores"),
     "A step source Vin driving a series R, L and C, with the output vC across the capacitor.",
     "The series RLC circuit: two energy stores, a second-order response.")
def rlc():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_{in}", "left"); f.res((0, 2.6), (2.6, 2.6), "R"); f.ind((2.6, 2.6), (5.2, 2.6), "L")
    f.dot((5.2, 2.6)); f.cap((5.2, 2.6), (5.2, 0), "C"); f.wire((5.2, 2.6), (6.4, 2.6)); f.term((6.4, 2.6), "v_C")
    f.wire((0, 0), (6.4, 0)); f.dot((5.2, 0)); f.gnd((2.6, 0)); f.dot((2.6, 0))
    return f


@fig("laplace_rc", ("h4", "From differential equations to algebra"),
     "An RC low-pass filter drawn with impedances: R in series, the capacitor as 1/sC to ground, input Vin(s), output Vout(s).",
     "In the s-domain the RC low-pass is a voltage divider: V<sub>out</sub>/V<sub>in</sub> = (1/sC)/(R + 1/sC) = 1/(1 + sRC).")
def laplace_rc():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_{in}(s)", "left"); f.res((0, 2.6), (2.8, 2.6), "R"); f.dot((2.8, 2.6))
    f.cap((2.8, 2.6), (2.8, 0), "1/sC"); f.wire((2.8, 2.6), (4.0, 2.6)); f.term((4.0, 2.6), "V_{out}(s)")
    f.wire((0, 0), (4.0, 0)); f.dot((2.8, 0)); f.gnd((1.4, 0)); f.dot((1.4, 0))
    return f
