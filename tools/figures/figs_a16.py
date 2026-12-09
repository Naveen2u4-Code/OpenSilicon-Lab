"""A16 · PLLs, high-speed I/O and RF."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


@fig("starved", ("h4", "The current-starved ring"),
     "One current-starved inverter stage: from VDD, a PMOS current source MPS with gate bias vbp, the inverter PMOS MP and NMOS MN whose gates form the input, and an NMOS current source MNS whose gate is the control voltage vc. The output node between MP and MN drives the load capacitance CL to ground.",
     "One stage of the lab's ring. M<sub>PS</sub> and M<sub>NS</sub> limit the current that charges and discharges C<sub>L</sub>; v<sub>c</sub> sets it and a mirror makes v<sub>bp</sub>.")
def starved():
    f = Fig()
    f.vdd((0, 4.0))
    mps = f.pmos((0, 4.0), gate="right", name="M_{PS}")
    mp = f.pmos(mps.d, gate="left", name="M_P")
    f.wire(mp.d, (mp.d[0], mp.d[1] - 0.5))
    out = (mp.d[0], mp.d[1] - 0.25)
    mn = f.nmos((mp.d[0], mp.d[1] - 0.5), gate="left", name="M_N")
    mns = f.nmos(mn.s, gate="right", name="M_{NS}")
    f.gnd(mns.s)
    f.wire(mps.g, (mps.g[0] + 0.6, mps.g[1])); f.text((mps.g[0] + 0.6, mps.g[1]), "v_{bp}", "right", gap=0.12)
    f.wire(mns.g, (mns.g[0] + 0.6, mns.g[1])); f.text((mns.g[0] + 0.6, mns.g[1]), "v_c", "right", gap=0.12)
    xg = mp.g[0] - 0.6
    f.wire(mp.g, (xg, mp.g[1]), (xg, mn.g[1]), mn.g); f.dot((xg, out[1]))
    f.wire((xg, out[1]), (xg - 0.8, out[1])); f.term((xg - 0.8, out[1]), "in", "left")
    f.dot(out); f.wire(out, (2.6, out[1])); f.dot((2.6, out[1]))
    f.wire((2.6, out[1]), (3.8, out[1])); f.term((3.8, out[1]), "out", "right")
    f.cap((2.6, out[1]), (2.6, out[1] - 1.6), "C_L", gap=0.5); f.gnd((2.6, out[1] - 1.6))
    return f


@fig("pllblock", ("h4", "The loop"),
     "Charge-pump PLL: the reference and the divided output enter the phase-frequency detector, whose UP and DN outputs drive the charge pump; the charge pump feeds the loop filter, whose voltage vc controls the VCO. The VCO output is the PLL output and also goes through a divide-by-N back to the detector.",
     "A charge-pump PLL. In lock the divided output has the same frequency and phase as the reference, so f<sub>out</sub> = N f<sub>ref</sub>.")
def pllblock():
    f = Fig()
    f.term((-1.4, 0), "f_{ref}", "left")
    a = f.box((0.6, 0), 2.0, 1.6, "PFD"); f.arrow((-1.3, 0), a["l"])
    b = f.box((3.9, 0), 2.0, 1.6, "CP"); f.arrow((1.6, 0.35), (2.9, 0.35), "UP", "top", gap=0.25); f.arrow((1.6, -0.35), (2.9, -0.35), "DN", "bottom", gap=0.3)
    c = f.box((7.2, 0), 2.0, 1.6, "filter"); f.arrow(b["r"], c["l"])
    d = f.box((10.5, 0), 2.0, 1.6, "VCO"); f.arrow(c["r"], d["l"], "v_c", "top", gap=0.15)
    f.wire(d["r"], (13.4, 0)); f.dot((12.3, 0)); f.term((13.4, 0), "f_{out}", "right")
    n = f.box((7.2, -2.6), 2.0, 1.2, "÷ N")
    f.wire((12.3, 0), (12.3, -2.6), n["r"]); f.wire(n["l"], (0.6, -2.6)); f.arrow((0.6, -2.6), a["b"])
    f.text((3.9, -2.6), "f_{out} / N", "top", gap=0.15, color=NOTE, size=11)
    return f


@fig("pfd", ("h4", "Phase-frequency detector"),
     "Phase-frequency detector: two D flip-flops with their D inputs tied high. The reference clocks the upper one, whose output is UP; the divided clock clocks the lower one, whose output is DN. An AND gate of UP and DN resets both flip-flops.",
     "Two flip-flops and an AND gate. Whichever edge comes first sets its output; the second edge sets the other, and the AND gate clears both a moment later.")
def pfd():
    f = Fig()
    for yc, top in ((1.6, True), (-1.6, False)):
        f.box((2, yc), 2.0, 1.6, "")
        yd, yc2 = (yc + 0.5, yc - 0.5) if top else (yc - 0.5, yc + 0.5)
        f.text((1.0, yd), "D", "right", gap=0.12, size=11); f.text((3.0, yd), "Q", "left", gap=0.12, size=11)
        f.text((1.0, yc2), "clk", "right", gap=0.12, size=11); f.text((3.0, yc2), "R", "left", gap=0.12, size=11)
    f.wire((0.2, 2.1), (1.0, 2.1)); f.text((0.2, 2.1), "1", "left", gap=0.12)
    f.wire((0.2, -2.1), (1.0, -2.1)); f.text((0.2, -2.1), "1", "left", gap=0.12)
    f.term((-0.4, 1.1), "f_{ref}", "left"); f.wire((-0.4, 1.1), (1.0, 1.1))
    f.term((-0.4, -1.1), "f_{out}/N", "left"); f.wire((-0.4, -1.1), (1.0, -1.1))
    f.wire((3.0, 2.1), (5.6, 2.1)); f.term((5.6, 2.1), "UP", "right"); f.dot((4.4, 2.1))
    f.wire((3.0, -2.1), (5.6, -2.1)); f.term((5.6, -2.1), "DN", "right"); f.dot((4.4, -2.1))
    g = f.box((4.4, 0), 1.0, 1.0, "AND")
    f.wire((4.4, 2.1), g["t"]); f.wire((4.4, -2.1), g["b"])
    f.wire(g["l"], (3.5, 0)); f.dot((3.5, 0)); f.wire((3.5, 0), (3.5, 1.1), (3.0, 1.1)); f.wire((3.5, 0), (3.5, -1.1), (3.0, -1.1))
    f.text((3.5, 0), "reset", "left", gap=0.15, color=NOTE, size=11)
    return f


@fig("chargepump", ("h4", "Charge pump and loop filter"),
     "Charge pump and loop filter: a current source ICP from VDD through a switch closed by UP charges node vc; a second switch closed by DN and a current source ICP to ground discharge it. From vc, a resistor R in series with C1 goes to ground, and a small capacitor C2 goes from vc to ground.",
     "UP pushes I<sub>CP</sub> into the filter, DN pulls it out. R in series with C<sub>1</sub> makes the stabilising zero; C<sub>2</sub> smooths the pulses that R would put on v<sub>c</sub>.")
def chargepump():
    f = Fig()
    f.vdd((0, 4.4))
    f.isrc((0, 4.4), (0, 2.8), "I_{CP}", "left")
    f.switch((0, 2.8), (0, 1.2)); f.text((0, 2.0), "UP", "right", gap=0.45)
    f.dot((0, 0.6)); f.wire((0, 1.2), (0, 0.0))
    f.switch((0, 0.0), (0, -1.6)); f.text((0, -0.8), "DN", "right", gap=0.45)
    f.isrc((0, -1.6), (0, -3.2), "I_{CP}", "left"); f.gnd((0, -3.2))
    f.wire((0, 0.6), (4.6, 0.6)); f.dot((2.2, 0.6)); f.dot((4.6, 0.6))
    f.text((1.3, 0.6), "v_c", "top", gap=0.15)
    f.res((2.2, 0.6), (2.2, -1.2), "R", "right"); f.cap((2.2, -1.2), (2.2, -2.8), "C_1", "right"); f.gnd((2.2, -2.8))
    f.cap((4.6, 0.6), (4.6, -1.2), "C_2", "right"); f.gnd((4.6, -1.2))
    f.wire((4.6, 0.6), (5.8, 0.6)); f.term((5.8, 0.6), "to VCO", "right")
    return f


@fig("link", ("h4", "Anatomy of a link"),
     "Serial link: on the transmitter, a serializer and a driver with feed-forward equalisation; then the channel of package, board traces and connectors; on the receiver, a CTLE, a sampler with decision feedback, the clock and data recovery loop that sets the sampling clock, and a deserializer. A PLL makes the transmit clock.",
     "A serial link. The PLL makes the transmit clock; the receiver extracts its own clock from the data.")
def link():
    f = Fig()
    xs = [0, 2.6, 5.6, 8.6, 11.4, 14.4]
    labels = ["SER", "TX + FFE", "channel", "CTLE", "RX + DFE", "DES"]
    fills = ["#eef0fb", "#eef0fb", "#fdebd8", "#e6f4ea", "#e6f4ea", "#e6f4ea"]
    prev = None
    for x, t, fl in zip(xs, labels, fills):
        b = f.box((x, 0), 2.0 if t != "channel" else 2.2, 1.5, t, fill=fl)
        if prev:
            f.arrow(prev, b["l"])
        prev = b["r"]
    p = f.box((1.3, -2.4), 1.6, 1.0, "PLL"); f.arrow(p["t"], (1.3, -0.75))
    c = f.box((11.4, -2.4), 2.0, 1.0, "CDR"); f.arrow(c["t"], (11.4, -0.75)); f.wire((12.4, 0), (12.6, 0))
    f.wire((12.6, 0.0), (12.6, -2.4), c["r"])
    f.text((1.3, 1.3), "transmitter", "top", gap=0.1, color=NOTE, size=11)
    f.text((12.9, 1.3), "receiver", "top", gap=0.1, color=NOTE, size=11)
    return f


@fig("ctle", ("h4", "The CTLE"),
     "CTLE: a differential pair M1 and M2 with drain resistors RD to VDD and load capacitors CL; each source has its own tail current source to ground, and the two sources are joined by a resistor RS in parallel with a capacitor CS.",
     "The CTLE: a differential pair whose source degeneration R<sub>S</sub> is bypassed by C<sub>S</sub> at high frequency. The gain rises from g<sub>m</sub>R<sub>D</sub>/(1 + g<sub>m</sub>R<sub>S</sub>/2) to g<sub>m</sub>R<sub>D</sub>.")
def ctle():
    f = Fig()
    D = 4.0
    f.wire((0, 3.6), (D, 3.6)); f.wire((D / 2, 3.6), (D / 2, 4.1)); f.vdd((D / 2, 4.1)); f.dot((D / 2, 3.6))
    f.res((0, 3.6), (0, 1.9), "R_D", "left"); f.res((D, 3.6), (D, 1.9), "R_D", "right")
    m1 = f.nmos((0, 1.9), gate="left", name="M_1"); m2 = f.nmos((D, 1.9), gate="right", name="M_2")
    f.dot((0, 1.9)); f.dot((D, 1.9))
    f.wire((0, 1.9), (-2.8, 1.9)); f.cap((-2.8, 1.9), (-2.8, 0.4), "C_L", "left"); f.gnd((-2.8, 0.4))
    f.wire((D, 1.9), (D + 2.8, 1.9)); f.cap((D + 2.8, 1.9), (D + 2.8, 0.4), "C_L", "right"); f.gnd((D + 2.8, 0.4))
    f.text((-1.9, 1.9), "v_{o-}", "top", gap=0.15); f.text((D + 1.9, 1.9), "v_{o+}", "top", gap=0.15)
    f.wire(m1.g, (m1.g[0] - 0.5, m1.g[1])); f.term((m1.g[0] - 0.5, m1.g[1]), "v_{i+}", "bottom")
    f.wire(m2.g, (m2.g[0] + 0.5, m2.g[1])); f.term((m2.g[0] + 0.5, m2.g[1]), "v_{i-}", "bottom")
    y = m1.s[1]
    f.dot(m1.s); f.dot(m2.s)
    f.res((0, y), (D, y), "R_S", "top")
    f.wire((0, y), (0, y - 1.0)); f.wire((D, y), (D, y - 1.0))
    f.cap((0, y - 1.0), (D, y - 1.0), "C_S", "bottom", gap=0.55)
    f.dot((0, y - 1.0)); f.dot((D, y - 1.0))
    f.isrc((0, y - 1.0), (0, y - 2.8), "I_0", "left"); f.gnd((0, y - 2.8))
    f.isrc((D, y - 1.0), (D, y - 2.8), "I_0", "right"); f.gnd((D, y - 2.8))
    return f


@fig("spiral", ("h4", "Spiral inductors"),
     "Top view of the lab's square spiral inductor: four turns from the outer terminal inwards, 200 micrometres outside and 108 inside, with the inner end brought out on a lower metal underpass drawn dashed.",
     "The lab's spiral: 4 turns, 10 µm wide with 2 µm gaps, 200 µm outside, 3 µm thick aluminium. The inner end leaves on an underpass in a lower metal (dashed).")
def spiral():
    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "labs", "a16", "scripts"))
    import spiral as sp
    f = Fig()
    k = 0.032                                      # drawing units per micrometre
    pts = []
    for (x, y), d, ln in sp.segments(4, 200, 10, 2):
        pts.append((x * k, y * k))
    x, y = pts[-1][0] + d[0] * ln * k, pts[-1][1] + d[1] * ln * k
    pts.append((x, y))
    import schemdraw.elements as e
    for a, b in zip(pts, pts[1:]):
        f.add(e.Line().at(a).to(b).linewidth(5).color("#c58a2b"))
    f.wire((pts[0][0] - 1.0, pts[0][1]), pts[0]); f.term((pts[0][0] - 1.0, pts[0][1]), "port 1", "left")
    ln2 = e.Line().at((x, y)).to((-1.0, y)).linestyle("--").color("#5b6475")
    f.add(ln2); f.term((-1.0, y), "port 2", "left")
    f.text((3.2, -0.6), "200 µm", "bottom", gap=0.05, color=NOTE, size=11)
    return f
