"""A12 · Power management."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


@fig("ldo", ("h4", "LDO architecture"),
     "Low-dropout regulator: a PMOS pass transistor Mp from VIN to VOUT; a resistive divider R1, R2 feeds a fraction of VOUT back to the error amplifier, which compares it with VREF and drives the pass-transistor gate through a buffer. The output has a capacitor CL with series resistance ESR and the load current ILOAD.",
     "The LDO: an error amplifier compares βV<sub>OUT</sub> with V<sub>REF</sub> and drives the gate of the PMOS pass device through a buffer. V<sub>OUT</sub> = V<sub>REF</sub>(1 + R<sub>1</sub>/R<sub>2</sub>).")
def ldo():
    f = Fig()
    XP = 4.2
    mp = f.pmos((XP, 4.2), gate="left", name="M_p")
    f.wire((XP, 4.2), (XP, 4.8)); f.term((XP, 4.8), "V_{IN}", "top")
    YO = 2.0
    f.wire(mp.d, (XP, YO)); f.dot((XP, YO))
    f.wire((XP, YO), (10.4, YO)); f.term((10.4, YO), "V_{OUT}")
    # divider
    f.dot((5.4, YO)); f.res((5.4, YO), (5.4, 0.0), "R_1"); f.dot((5.4, 0.0))
    f.res((5.4, 0.0), (5.4, -2.0), "R_2"); f.gnd((5.4, -2.0))
    # CL with ESR, load
    f.dot((7.0, YO)); f.cap((7.0, YO), (7.0, 0.4), "C_L"); f.res((7.0, 0.4), (7.0, -1.4), "ESR"); f.gnd((7.0, -1.4))
    f.dot((9.2, YO)); f.isrc((9.2, YO), (9.2, -0.4), "I_{LOAD}"); f.gnd((9.2, -0.4))
    # error amplifier and buffer
    oa = f.opamp((-2.6, 1.0))
    f.wire(oa.inv, (oa.inv[0] - 0.7, oa.inv[1])); f.term((oa.inv[0] - 0.7, oa.inv[1]), "V_{REF}", "left")
    f.wire((5.4, 0.0), (4.6, 0.0), (4.6, -0.9), (oa.ni[0] - 0.4, -0.9), (oa.ni[0] - 0.4, oa.ni[1]), oa.ni)
    f.text((2.0, -0.9), "βV_{OUT}", "bottom", gap=0.15, size=12)
    b = f.amp((oa.out[0] + 0.4, oa.out[1]), "×1", size=1.2)
    f.wire(oa.out, b.i)
    f.wire(b.o, (b.o[0] + 0.3, b.o[1]), (b.o[0] + 0.3, mp.g[1]), mp.g)
    f.text((b.o[0] + 0.45, (b.o[1] + mp.g[1]) / 2), "gate", "right", gap=0.05, color=NOTE, size=11)
    return f


@fig("buck", ("h4", "The buck converter"),
     "Synchronous buck converter: input source VIN, a high-side switch from VIN to the switch node, a low-side switch from the switch node to ground, an inductor L from the switch node to the output, output capacitor C and load resistor R.",
     "The buck power stage: the switch node toggles between V<sub>IN</sub> and ground; the LC filter passes its average, D·V<sub>IN</sub>. In an asynchronous buck the low-side switch is a diode.")
def buck():
    f = Fig()
    f.vsrc((0, 0), (0, 2.6), "V_{IN}", "left"); f.gnd((0, 0))
    f.wire((0, 2.6), (0.8, 2.6))
    f.switch((0.8, 2.6), (2.8, 2.6), "S_H", "top")
    f.wire((2.8, 2.6), (3.4, 2.6)); f.dot((3.4, 2.6)); f.text((3.4, 2.85), "V_{SW}", "top", gap=0.15, size=12)
    f.switch((3.4, 2.6), (3.4, 0.4), "S_L", "left"); f.gnd((3.4, 0.4))
    f.ind((3.4, 2.6), (6.0, 2.6), "L", "bottom")
    f.dot((6.0, 2.6)); f.cap((6.0, 2.6), (6.0, 0.6), "C"); f.gnd((6.0, 0.6))
    f.wire((6.0, 2.6), (7.6, 2.6)); f.dot((7.6, 2.6)); f.res((7.6, 2.6), (7.6, 0.6), "R"); f.gnd((7.6, 0.6))
    f.wire((7.6, 2.6), (8.6, 2.6)); f.term((8.6, 2.6), "V_{OUT}")
    f.arrow((4.0, 3.2), (5.4, 3.2), "i_L", "top")
    return f
