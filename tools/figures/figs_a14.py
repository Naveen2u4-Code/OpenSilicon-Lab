"""A14 · Nyquist data converters."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


@fig("r2r", ("h4", "R-2R ladder"),
     "Four-bit R-2R ladder: a 2R resistor to ground at the left, series resistors R between four nodes, and a 2R resistor from each node to its bit input b0 to b3. The output is the right-hand node.",
     "A 4-bit R-2R ladder. Each bit input is switched to V<sub>REF</sub> (1) or ground (0). Looking left from any node, everything beyond the next R is worth 2R.")
def r2r():
    f = Fig()
    f.res((0, 0), (0, -2.2), "2R", "left"); f.gnd((0, -2.2)); f.wire((0, 0), (1.8, 0))
    for k in range(4):
        x = 1.8 + 2.6 * k
        f.dot((x, 0)); f.res((x, 0), (x, -2.2), "2R"); f.term((x, -2.3), f"b_{k}", "bottom")
        if k < 3:
            f.res((x, 0), (x + 2.6, 0), "R")
    f.wire((9.6, 0), (11, 0)); f.term((11, 0), "v_{out}", "right")
    return f


@fig("steer", ("h4", "Current steering"),
     "Current-steering cell: a current source transistor with a cascode transistor above it feeds two switch transistors driven by the bit and its complement, which steer the current to one of two load resistors connected to VDD.",
     "One cell. The current I never stops; the bit only decides which load it flows through. Other cells connect to the same two outputs.")
def steer():
    f = Fig()
    f.vdd((1, 2.4)); f.vdd((5, 2.4))
    f.res((1, 2.4), (1, 0.4), "R_L", "left"); f.res((5, 2.4), (5, 0.4), "R_L")
    a = f.nmos((1, 0), gate="left"); b = f.nmos((5, 0), gate="right")
    f.wire((1, 0.4), a.d); f.wire((5, 0.4), b.d)
    f.dot((1, 0.3)); f.dot((5, 0.3))
    f.wire((1, 0.3), (-0.8, 0.3)); f.term((-0.8, 0.3), "V_{OUT-}", "left")
    f.wire((5, 0.3), (6.8, 0.3)); f.term((6.8, 0.3), "V_{OUT+}", "right")
    f.term(a.g, "b", "left"); f.term(b.g, "b̄", "right")
    ys = a.s[1]
    f.wire(a.s, (5, ys)); f.dot((3, ys))
    m2 = f.nmos((3, ys), gate="left", name="cascode"); m1 = f.nmos(m2.s, gate="left", name="I")
    f.term(m2.g, "V_{B2}", "left"); f.term(m1.g, "V_{B1}", "left"); f.gnd(m1.s)
    return f


@fig("capdac", ("h4", "Charge redistribution"),
     "Four-bit charge-redistribution SAR ADC: capacitors 8C, 4C, 2C, C and a dummy C share a top plate X; their bottom plates are switched between the input, VREF and ground; X drives a comparator whose output goes to the SAR logic, which controls the switches. A reset switch connects X to ground while sampling.",
     "A 4-bit charge-redistribution SAR ADC. The array is sampling capacitor and DAC at once. The bottom of each capacitor can be switched to v<sub>in</sub>, V<sub>REF</sub> or ground; the dummy C only to v<sub>in</sub> or ground.")
def capdac():
    f = Fig()
    for k, t in enumerate(("8C", "4C", "2C", "C", "C")):
        x = 1.0 + 1.9 * k
        f.cap((x, 0), (x, -1.8), t); f.dot((x, 0))
        f.term((x, -1.9), f"b_{3 - k}" if k < 4 else "dummy", "bottom")
    f.wire((-0.8, 0), (10.4, 0)); f.text((9.5, 0), "X", "top", gap=0.2)
    f.switch((-0.8, 0), (-0.8, -1.8), "reset", "left", gap=0.5); f.gnd((-0.8, -1.8))
    c = f.opamp((10.6, -0.62))
    f.wire((10.4, 0), c.inv)
    f.gnd(c.ni)
    f.wire(c.out, (c.out[0] + 0.4, c.out[1]))
    xb = c.out[0] + 1.7
    b = f.box((xb, c.out[1]), 2.6, 1.5, "SAR logic")
    f.wire(b["b"], (xb, -4.0), (5.0, -4.0)); f.arrow((5.0, -4.0), (5.0, -3.0))
    f.text((8.6, -4.0), "switch controls", "bottom", gap=0.15, color=NOTE, size=11)
    return f


@fig("flash", ("h4", "Flash"),
     "Two-bit flash ADC: a string of four resistors R between VREF and ground makes three reference levels; three comparators compare the input with each and drive a thermometer-to-binary decoder.",
     "A 2-bit flash ADC. The comparators' outputs form a thermometer code: all 1s below the input, 0s above it.")
def flash():
    f = Fig()
    f.vdd((2, 1.2), "V_{REF}")
    ys = (0, -2.6, -5.2)
    pts = [1.2, -0.9, -3.5, -6.1, -8.0]
    for a, b in zip(pts, pts[1:]):
        f.res((2, a), (2, b), "R", "left")
    f.gnd((2, -8.0))
    outs = []
    for y, yr in zip(ys, pts[1:4]):
        c = f.opamp((4.4, y - 0.27), flip=True)
        f.dot((2, yr)); f.wire((2, yr), (3.8, yr), (3.8, c.inv[1]), c.inv)
        f.wire(c.ni, (3.2, c.ni[1]))
        outs.append((c.out, c.ni[1]))
    f.wire((3.2, outs[0][1] + 1.0), (3.2, outs[2][1]))
    f.dot((3.2, outs[0][1])); f.dot((3.2, outs[1][1]))
    f.term((3.2, outs[0][1] + 1.0), "v_{in}", "top")
    x = outs[0][0][0] + 2.0
    f.box((x + 0.2, outs[1][0][1]), 2.6, 7.2, "decoder")
    for o, _ in outs:
        f.wire(o, (x - 1.1, o[1]))
    f.arrow((x + 1.5, outs[1][0][1]), (x + 2.6, outs[1][0][1])); f.text((x + 2.6, outs[1][0][1]), "2 bits", "right")
    return f


@fig("pipe", ("h4", "Pipeline"),
     "One pipeline stage: the input is sampled, a coarse sub-ADC produces the digit d, a DAC converts d back, the difference is taken and amplified by two to give the residue for the next stage.",
     "One pipeline stage. S/H, DAC, subtraction and gain are usually one switched-capacitor circuit, the multiplying DAC (MDAC).")
def pipe():
    f = Fig()
    G = "#fdebd8"
    f.term((-2.2, 0), "V_i", "left"); f.wire((-2.1, 0), (0, 0))
    s = f.box((0.9, 0), 1.8, 1.2, "S/H", fill=G); f.wire((-0.4, 0), s["l"])
    f.dot((-1.0, 0)); f.wire((-1.0, 0), (-1.0, -2.6))
    q = f.box((1.0, -2.6), 2.4, 1.2, "sub-ADC"); f.wire((-1.0, -2.6), q["l"])
    d = f.box((5.0, -2.6), 1.8, 1.2, "DAC", fill=G)
    f.wire(q["r"], d["l"]); f.dot((3.2, -2.6)); f.arrow((3.2, -2.6), (3.2, -4.2)); f.text((3.2, -4.2), "digit d", "right", gap=0.3)
    m = f.summer((5.0, 0), signs={"l": "+", "b": "−"})
    f.arrow(s["r"], m["l"]); f.arrow(d["t"], m["b"])
    a = f.amp((6.6, 0), "2", size=2.0); f.wire(m["r"], a.i)
    f.arrow(a.o, (a.o[0] + 1.4, 0)); f.text((a.o[0] + 1.4, 0), "residue, to next stage", "right", gap=0.2)
    return f
