"""A10 · Op-amp design."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()
DX = 3.0


def vrail(f, x0, x1, y, text="V_{DD}"):
    f.wire((x0, y), (x1, y)); mid = (x0 + x1) / 2
    f.wire((mid, y), (mid, y + 0.6)); f.vdd((mid, y + 0.6), text); f.dot((mid, y))


def gate_label(f, m, text, side):
    """Short wire from a gate to a bias label. side: 'left' or 'right'."""
    x, y = m.g
    x2 = x - 0.6 if side == "left" else x + 0.6
    f.wire(m.g, (x2, y)); f.text((x2, y), text, side, gap=0.12)


@fig("two_stage", ("h4", "Structure"),
     "Two-stage Miller op-amp: first stage is a five-transistor OTA (NMOS pair M1 and M2, PMOS mirror M3 and M4, tail M5); its output node drives the gate of the PMOS common-source transistor M6, loaded by the NMOS current sink M7. A resistor Rz in series with the Miller capacitor Cc connects the first-stage output to the op-amp output, which drives the load capacitor CL.",
     "The two-stage Miller op-amp: a 5-transistor OTA (gain g<sub>m1</sub>(r<sub>o2</sub> ‖ r<sub>o4</sub>)), a common-source second stage M<sub>6</sub>/M<sub>7</sub> (gain g<sub>m6</sub>(r<sub>o6</sub> ‖ r<sub>o7</sub>)), and R<sub>z</sub>-C<sub>c</sub> across the second stage.")
def two_stage():
    f = Fig()
    X6 = 6.6
    m1 = f.nmos((0, 0), gate="left", name="M_1"); m2 = f.nmos((DX, 0), gate="right", name="M_2")
    f.wire(m1.g, (-1.2, m1.g[1])); f.term((-1.2, m1.g[1]), "V_{in-}", "left")
    f.wire(m2.g, (DX + 0.9, m2.g[1])); f.term((DX + 0.9, m2.g[1]), "V_{in+}", "bottom")
    f.wire(m1.s, (0, -2.2), (DX, -2.2), m2.s); f.dot((DX / 2, -2.2))
    m5 = f.nmos((DX / 2, -2.2), gate="left", name="M_5"); f.gnd(m5.s); gate_label(f, m5, "V_b", "left")
    m3 = f.pmos((0, 3.0), gate="right", name="M_3"); m4 = f.pmos((DX, 3.0), gate="left", name="M_4")
    m6 = f.pmos((X6, 3.0), gate="left", name="M_6")
    f.wire((0, 3.0), (X6, 3.0)); f.wire((DX / 2, 3.0), (DX / 2, 3.6)); f.vdd((DX / 2, 3.6)); f.dot((DX / 2, 3.0)); f.dot((DX, 3.0))
    f.wire(m3.g, m4.g); f.dot((DX / 2, m3.g[1]))
    f.wire(m3.d, m1.d); f.wire(m4.d, m2.d)
    f.dot((0, 0.6)); f.wire((0, 0.6), (DX / 2, 0.6), (DX / 2, m3.g[1]))
    # first-stage output node 1
    J = (4.7, 0.6)
    f.dot((DX, 0.6)); f.wire((DX, 0.6), J); f.dot(J); f.text((DX + 0.2, 0.6), "1", "top", gap=0.15, size=11)
    f.wire(J, (J[0], m6.g[1]), m6.g)
    f.res(J, (J[0], -0.9), "R_z", "left")
    f.cap((J[0], -0.9), (X6, -0.9), "C_c", "bottom")
    m7 = f.nmos((X6, -2.2), gate="left", name="M_7"); f.gnd(m7.s); gate_label(f, m7, "V_b", "left")
    f.wire(m6.d, (X6, -2.2)); f.dot((X6, -0.9)); f.dot((X6, 0.6))
    f.wire((X6, 0.6), (X6 + 2.4, 0.6)); f.term((X6 + 2.4, 0.6), "V_{out}"); f.dot((X6 + 1.4, 0.6))
    f.cap((X6 + 1.4, 0.6), (X6 + 1.4, -1.0), "C_L"); f.gnd((X6 + 1.4, -1.0))
    return f


@fig("telescopic", ("h4", "Telescopic cascode"),
     "Fully differential telescopic cascode op-amp: on each side, from the supply down, a PMOS current source (M7, M8) with gate at VCMFB, a PMOS cascode (M5, M6) at Vb2, the output node, an NMOS cascode (M3, M4) at Vb1 and the input transistor (M1, M2); the two input transistors share the tail M0.",
     "Telescopic cascode: five devices stacked between the rails on each side. Very high gain and only one non-dominant pole, but a small output swing and a narrow input range.")
def telescopic():
    f = Fig()
    D = 5.6
    m7 = f.pmos((0, 6.0), gate="left", name="M_7"); m8 = f.pmos((D, 6.0), gate="right", name="M_8")
    vrail(f, 0, D, 6.0)
    gate_label(f, m7, "V_{CMFB}", "left"); gate_label(f, m8, "V_{CMFB}", "right")
    m5 = f.pmos((0, 4.33), gate="left", name="M_5"); m6 = f.pmos((D, 4.33), gate="right", name="M_6")
    gate_label(f, m5, "V_{b2}", "left"); gate_label(f, m6, "V_{b2}", "right")
    m3 = f.nmos((0, 2.0), gate="left", name="M_3"); m4 = f.nmos((D, 2.0), gate="right", name="M_4")
    gate_label(f, m3, "V_{b1}", "left"); gate_label(f, m4, "V_{b1}", "right")
    f.wire(m5.d, m3.d); f.wire(m6.d, m4.d)
    f.dot((0, 2.35)); f.wire((0, 2.35), (1.2, 2.35)); f.term((1.2, 2.35), "V_{out-}", "right")
    f.dot((D, 2.35)); f.wire((D, 2.35), (D - 1.2, 2.35)); f.term((D - 1.2, 2.35), "V_{out+}", "left")
    m1 = f.nmos((0, 0.33), gate="left", name="M_1"); m2 = f.nmos((D, 0.33), gate="right", name="M_2")
    f.wire(m1.g, (-1.0, m1.g[1])); f.term((-1.0, m1.g[1]), "V_{in+}", "left")
    f.wire(m2.g, (D + 1.0, m2.g[1])); f.term((D + 1.0, m2.g[1]), "V_{in-}", "right")
    f.wire(m1.s, (0, -1.8), (D, -1.8), m2.s); f.dot((D / 2, -1.8))
    m0 = f.nmos((D / 2, -1.8), gate="left", name="M_0"); f.gnd(m0.s); gate_label(f, m0, "V_b", "left")
    return f


@fig("folded", ("h4", "Folded cascode"),
     "Folded-cascode OTA with NMOS inputs: PMOS current sources M3 and M4 at the top feed the folding nodes A and B; the input pair M1, M2 with tail M0 pulls its drain currents out of A and B; PMOS cascodes M5 and M6 carry the rest down into a wide-swing NMOS cascode mirror M7 to M10; the output is at the drains of M6 and M8.",
     "Folded cascode: the input pair's current is folded at nodes A and B into PMOS cascodes M<sub>5</sub>/M<sub>6</sub>. One stage, gain g<sub>m1</sub>R<sub>out</sub>, wider input and output ranges than the telescopic, but more current and more noise.")
def folded():
    f = Fig()
    R = 7.0
    m3 = f.pmos((0, 6.0), gate="left", name="M_3"); m4 = f.pmos((R, 6.0), gate="right", name="M_4")
    vrail(f, 0, R, 6.0)
    gate_label(f, m3, "V_{b1}", "left"); gate_label(f, m4, "V_{b1}", "right")
    m5 = f.pmos((0, 3.9), gate="left", name="M_5"); m6 = f.pmos((R, 3.9), gate="right", name="M_6")
    gate_label(f, m5, "V_{b2}", "left"); gate_label(f, m6, "V_{b2}", "right")
    f.wire(m3.d, m5.s); f.wire(m4.d, m6.s)
    # input pair between the branches, drains folded up into A and B
    yA = 4.2
    m1 = f.nmos((2.4, 2.9), gate="left", name="M_1"); m2 = f.nmos((R - 2.4, 2.9), gate="right", name="M_2")
    f.wire(m1.d, (2.4, yA), (0, yA)); f.dot((0, yA)); f.text((0.15, yA), "A", "top", gap=0.12, size=11)
    f.wire(m2.d, (R - 2.4, yA), (R, yA)); f.dot((R, yA)); f.text((R - 0.15, yA), "B", "top", gap=0.12, size=11)
    f.wire(m1.g, (1.6, m1.g[1])); f.term((1.6, m1.g[1]), "V_{in+}", "bottom")
    f.wire(m2.g, (R - 1.6, m2.g[1])); f.term((R - 1.6, m2.g[1]), "V_{in-}", "bottom")
    f.wire(m1.s, (2.4, 0.9), (R - 2.4, 0.9), m2.s); f.dot((R / 2, 0.9))
    m0 = f.nmos((R / 2, 0.9), gate="left", name="M_0"); f.gnd(m0.s); gate_label(f, m0, "V_b", "left")
    # wide-swing NMOS cascode mirror
    m7 = f.nmos((0, 1.3), gate="left", name="M_7"); m8 = f.nmos((R, 1.3), gate="right", name="M_8")
    gate_label(f, m7, "V_{b3}", "left"); gate_label(f, m8, "V_{b3}", "right")
    f.wire(m5.d, m7.d); f.wire(m6.d, m8.d)
    m9 = f.nmos((0, -1.1), gate="right", name="M_9"); m10 = f.nmos((R, -1.1), gate="left", name="M_{10}")
    f.wire(m7.s, m9.d); f.wire(m8.s, m10.d); f.gnd(m9.s); f.gnd(m10.s)
    f.wire(m9.g, m10.g)
    f.dot((0, 1.75)); f.wire((0, 1.75), (1.0, 1.75), (1.0, m9.g[1])); f.dot((1.0, m9.g[1]))
    f.dot((R, 1.75)); f.wire((R, 1.75), (R + 1.4, 1.75)); f.term((R + 1.4, 1.75), "V_{out}")
    return f


@fig("cmfb", ("h4", "The CMFB loop"),
     "Common-mode feedback loop: a fully differential amplifier drives outputs Vout+ and Vout-. Two equal resistors RS from the outputs meet at a node that carries the output common mode Vcm. An error amplifier compares Vcm with a reference Vref, and its output VCMFB sets the bias of the amplifier's current sources.",
     "The CMFB loop: sense the output common mode (two resistors), compare it with V<sub>REF</sub>, and feed the error back to a bias that sets the output currents. The differential signal cancels at the sense node, so the loop sees only the common mode.")
def cmfb():
    f = Fig()
    f.box((0, 0), 2.6, 4.0, "OTA")
    f.term((-2.6, 1.0), "V_{in+}", "left"); f.wire((-2.6, 1.0), (-1.3, 1.0))
    f.term((-2.6, -1.0), "V_{in-}", "left"); f.wire((-2.6, -1.0), (-1.3, -1.0))
    for y, t in ((1.6, "V_{out+}"), (-1.6, "V_{out-}")):
        f.wire((1.3, y), (5.0, y)); f.term((5.0, y), t); f.dot((2.8, y))
    f.res((2.8, 1.6), (2.8, 0), "R_S", "right"); f.res((2.8, -1.6), (2.8, 0), "R_S", "right")
    f.dot((2.8, 0)); f.wire((2.8, 0), (3.9, 0)); f.text((3.9, 0), "V_{cm}", "right", gap=0.1)
    # error amplifier: + senses Vcm (net label), - gets VREF, output sets the OTA's current-source bias
    oa = f.opamp((-3.9, -3.6))
    f.wire(oa.ni, (oa.ni[0] - 0.6, oa.ni[1])); f.text((oa.ni[0] - 0.6, oa.ni[1]), "V_{cm}", "left", gap=0.1)
    f.wire(oa.inv, (oa.inv[0] - 0.7, oa.inv[1])); f.term((oa.inv[0] - 0.7, oa.inv[1]), "V_{REF}", "left")
    f.wire(oa.out, (0, oa.out[1]), (0, -2.0)); f.text((0.1, -2.7), "V_{CMFB}", "right", gap=0.05, size=12)
    return f


@fig("class_a", ("h4", "Class A: source follower"),
     "Class A output stage: NMOS source follower M1 with drain at VDD, gate at Vin, source at Vout, biased by a current source I1 to VSS; the load RL connects Vout to ground.",
     "Class A source follower: M<sub>1</sub> conducts all the time. Peak efficiency with a resistive load is 25 %, and the output cannot swing within V<sub>GS</sub> of the top rail.")
def class_a():
    f = Fig()
    m1 = f.nmos((0, 2.0), gate="left", name="M_1")
    f.wire((0, 2.0), (0, 2.6)); f.vdd((0, 2.6))
    f.wire(m1.g, (-1.2, m1.g[1])); f.term((-1.2, m1.g[1]), "V_{in}", "left")
    f.dot((0, 0.0)); f.wire(m1.s, (0, 0.0))
    f.isrc((0, 0.0), (0, -1.8), "I_1"); f.wire((0, -1.8), (0, -2.2)); f.text((0, -2.2), "V_{SS}", "bottom", gap=0.12)
    f.wire((0, 0.0), (3.4, 0.0)); f.term((3.4, 0.0), "V_{out}"); f.dot((2.2, 0.0))
    f.res((2.2, 0.0), (2.2, -1.8), "R_L"); f.gnd((2.2, -1.8))
    return f


@fig("push_pull", ("h4", "Class B and AB: push-pull"),
     "Push-pull output stage: NMOS M1 from VDD and PMOS M2 to VSS, sources joined at Vout which drives RL to ground. The gates are driven from Vin through two bias sources VB/2, one adding to Vin for the NMOS gate and one subtracting for the PMOS gate.",
     "Push-pull: M<sub>1</sub> sources current, M<sub>2</sub> sinks it. With V<sub>B</sub> = 0 (class B) there is a dead zone of ±V<sub>TH</sub> around zero; V<sub>B</sub> ≈ 2V<sub>TH</sub> (class AB) keeps both slightly on and removes it.")
def push_pull():
    f = Fig()
    m1 = f.nmos((0, 3.4), gate="left", name="M_1")
    f.wire((0, 3.4), (0, 4.0)); f.vdd((0, 4.0))
    m2 = f.pmos((0, -0.4), gate="left", name="M_2")
    f.wire(m1.s, (0, -0.4)); f.dot((0, 0.35))
    f.wire(m2.d, (0, -2.1)); f.text((0, -2.1), "V_{SS}", "bottom", gap=0.12)
    f.wire((0, 0.35), (2.6, 0.35)); f.term((2.6, 0.35), "V_{out}"); f.dot((1.5, 0.35))
    f.res((1.5, 0.35), (1.5, -1.5), "R_L"); f.gnd((1.5, -1.5))
    xg = -2.8; yin = (m1.g[1] + m2.g[1]) / 2
    f.vsrc((xg, yin), (xg, m1.g[1]), "V_B/2", "right"); f.wire((xg, m1.g[1]), m1.g)
    f.vsrc((xg, yin), (xg, m2.g[1]), "V_B/2", "right"); f.wire((xg, m2.g[1]), m2.g)
    f.dot((xg, yin)); f.wire((xg, yin), (xg - 1.2, yin)); f.term((xg - 1.2, yin), "V_{in}", "left")
    return f
