"""A13 · Comparators and switched capacitors."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


@fig("strongarm", ("h4", "The StrongARM latch"),
     "StrongARM comparator: clocked tail transistor M0, input pair M1 and M2 with drains p and q, cross-coupled NMOS M3, M4 and PMOS M5, M6 giving the outputs, and four PMOS precharge switches M7 to M10 that pull p, q and both outputs to VDD while the clock is low.",
     "The StrongARM latch: input pair M<sub>1,2</sub>, cross-coupled inverters M<sub>3–6</sub>, clocked tail M<sub>0</sub> and precharge switches M<sub>7–10</sub>. All gates marked φ share the clock.")
def strongarm():
    f = Fig()
    XL, XR, YO, YP, YT = 1.2, 7.2, -2.9, -5.2, -8.0
    f.wire((-4.2, 0), (12.6, 0)); f.text((4.2, 0), "V_{DD}", "top", gap=0.12)
    f.wire((4.2, 0), (4.2, 0))
    bus = {}
    for side, x, g_in, g_out, names in (("L", XL, "right", "left", ("M_5", "M_3", "M_1", "M_7", "M_9")),
                                        ("R", XR, "left", "right", ("M_6", "M_4", "M_2", "M_8", "M_{10}"))):
        sgn = -1 if side == "L" else 1
        mp = f.pmos((x, 0), gate=g_in, name=names[0])
        mn = f.nmos((x, -3.3), gate=g_in, name=names[1])
        mi = f.nmos((x, -5.6), gate=g_out, name=names[2])
        f.wire(mp.d, mn.d); f.wire(mn.s, mi.d); f.wire(mi.s, (x, YT)); f.dot((x, YO)); f.dot((x, YP))
        f.wire(mp.g, mn.g); bus[side] = mp.g[0]
        f.wire(mi.g, (mi.g[0] + sgn * 0.5, mi.g[1]))
        f.term((mi.g[0] + sgn * 0.5, mi.g[1]), "V_{IN+}" if side == "L" else "V_{IN-}", "left" if side == "L" else "right")
        # precharge of the output, then of p or q
        xa, xb = x + sgn * 2.4, x + sgn * 5.0
        mo = f.pmos((xa, 0), gate=g_out, name=names[3]); f.wire(mo.d, (xa, YO), (x, YO))
        f.wire(mo.g, (mo.g[0] + sgn * 0.15, mo.g[1])); f.text(mo.g, "φ", "left" if side == "L" else "right", gap=0.22)
        mq = f.pmos((xb, 0), gate=g_out, name=names[4]); f.wire(mq.d, (xb, YP), (x, YP))
        f.wire(mq.g, (mq.g[0] + sgn * 0.15, mq.g[1])); f.text(mq.g, "φ", "left" if side == "L" else "right", gap=0.22)
        f.text((x + sgn * 1.5, YO), "V_{OUT-}" if side == "L" else "V_{OUT+}", "bottom", gap=0.15)
        f.text((x + sgn * 2.4, YP), "p" if side == "L" else "q", "top", gap=0.15)
    # cross-coupling: each gate pair goes to the other output
    ya = YO + 0.7
    f.dot((bus["L"], ya)); f.wire((bus["L"], ya), (3.4, ya), (5.0, YO), (XR, YO))
    f.dot((bus["R"], ya)); f.wire((bus["R"], ya), (5.0, ya), (3.4, YO), (XL, YO))
    xm = (XL + XR) / 2
    f.wire((XL, YT), (XR, YT)); f.dot((xm, YT))
    m0 = f.nmos((xm, YT), gate="left", name="M_0"); f.gnd(m0.s)
    f.wire(m0.g, (m0.g[0] - 0.4, m0.g[1])); f.text((m0.g[0] - 0.4, m0.g[1]), "φ", "left", gap=0.2)
    return f


@fig("bottomplate", ("h4", "Bottom-plate sampling"),
     "Bottom-plate sampling: the input passes through a switch on phi1 to the left plate of the capacitor; the right plate X is connected to ground through a switch on the early clock phi1a and continues to the op-amp input.",
     "φ<sub>1a</sub> opens first and isolates node X. Whatever charge the input switch φ<sub>1</sub> injects a moment later has no path through C<sub>S</sub>.")
def bottomplate():
    f = Fig()
    f.term((-0.4, 0), "v_{in}", "left"); f.wire((-0.4, 0), (0, 0))
    f.switch((0, 0), (2.2, 0)); f.text((1.1, 0.55), "φ_1", "top", gap=0.2)
    f.cap((2.2, 0), (4.6, 0), "C_S", gap=0.6)
    f.dot((4.6, 0)); f.text((4.6, 0), "X", "top", gap=0.2)
    f.switch((4.6, 0), (4.6, -2.0)); f.text((5.1, -1.0), "φ_{1a}", "right", gap=0.1); f.gnd((4.6, -2.0))
    f.wire((4.6, 0), (6.2, 0)); f.term((6.2, 0))
    f.text((6.2, 0), "to op-amp", "top", gap=0.25, color=NOTE, size=11)
    return f


@fig("bootstrap", ("h4", "The bootstrap idea"),
     "Bootstrapped switch: during phi-bar a capacitor CB is charged to VDD between ground and the supply and the gate of the sampling NMOS is grounded; during phi the bottom of CB is connected to the input and its top to the gate, so VGS of the sampling switch stays at VDD.",
     "While φ̄ is high C<sub>B</sub> charges to V<sub>DD</sub> and the gate is grounded. While φ is high C<sub>B</sub> sits between input and gate like a battery: V<sub>G</sub> = v<sub>in</sub> + V<sub>DD</sub>.")
def bootstrap():
    f = Fig()
    YI = -3.0
    ms = f.nmos_h((4.2, YI), gate="up", name="M_S")
    gx, gy = ms.g
    f.term((-3.4, YI), "v_{in}", "left"); f.wire((-3.4, YI), ms.l)
    f.wire(ms.r, (8.6, YI)); f.term((8.6, YI), "v_{out}"); f.dot((7.6, YI)); f.cap((7.6, YI), (7.6, YI - 2.0), "C_H"); f.gnd((7.6, YI - 2.0))
    f.cap((0, 2.2), (0, 0), "C_B", "left", gap=0.6)
    f.dot((0, 0)); f.dot((0, 2.2))
    f.switch((0, 2.2), (0, 4.2)); f.text((-0.4, 3.2), "φ̄", "left", gap=0.15); f.vdd((0, 4.2))
    f.dot((-2.4, YI)); f.wire((-2.4, YI), (-2.4, 0)); f.switch((-2.4, 0), (-0.2, 0)); f.wire((-0.2, 0), (0, 0)); f.text((-1.3, -0.2), "φ", "bottom", gap=0.15)
    f.wire((0, 0), (1.4, 0)); f.switch((1.4, 0), (1.4, -1.8)); f.text((1.0, -0.9), "φ̄", "left", gap=0.1); f.gnd((1.4, -1.8))
    f.wire((0, 2.2), (1.8, 2.2)); f.switch((1.8, 2.2), (3.8, 2.2)); f.text((2.8, 2.75), "φ", "top", gap=0.15)
    f.wire((3.8, 2.2), (gx, 2.2), (gx, gy)); f.text((gx + 0.1, 2.2), "V_G", "top", gap=0.15)
    f.dot((gx, 0.6)); f.wire((gx, 0.6), (gx + 1.9, 0.6)); f.switch((gx + 1.9, 0.6), (gx + 1.9, -1.2)); f.text((gx + 2.4, -0.3), "φ̄", "right", gap=0.1); f.gnd((gx + 1.9, -1.2))
    return f


@fig("scres", ("h4", "A capacitor that acts as a resistor"),
     "A switched capacitor: node A connects through a switch on phi1 to the top of capacitor C, and through a switch on phi2 to node B; it behaves as a resistor of value one over f C between A and B.",
     "Each period moves C(V<sub>A</sub> − V<sub>B</sub>) from A to B: on average, a resistor 1/(fC).")
def scres():
    f = Fig()
    f.term((0, 0), "A", "left"); f.switch((0, 0), (2, 0)); f.text((1, 0.5), "φ_1", "top", gap=0.2)
    f.dot((2, 0)); f.cap((2, 0), (2, -2), "C"); f.gnd((2, -2))
    f.switch((2, 0), (4, 0)); f.text((3, 0.5), "φ_2", "top", gap=0.2); f.term((4, 0), "B")
    f.text((5.6, 0), "⇔", "center", size=18)
    f.term((6.8, 0), "A", "top"); f.res((6.8, 0), (9.2, 0)); f.term((9.2, 0), "B", "top")
    f.text((8, -0.4), r"$R=\frac{1}{fC}$", "bottom", gap=0.3)
    return f


@fig("scint", ("h4", "Stray-insensitive integrator"),
     "Switched-capacitor integrator: on phi1 the capacitor CS is connected between the input and ground; on phi2 its left plate is grounded and its right plate is connected to the inverting input of an op-amp with feedback capacitor CF.",
     "Non-inverting SC integrator: φ<sub>1</sub> samples v<sub>in</sub> on C<sub>S</sub>, φ<sub>2</sub> pushes that charge onto C<sub>F</sub>.")
def scint():
    f = Fig()
    oa = f.opamp((6.6, 0))
    y = oa.inv[1]
    f.term((-2.6, y), "v_{in}", "left"); f.switch((-2.6, y), (-0.6, y)); f.text((-1.6, y + 0.5), "φ_1", "top", gap=0.2)
    f.dot((-0.6, y)); f.switch((-0.6, y), (-0.6, y - 2)); f.text((-1.0, y - 1), "φ_2", "left", gap=0.2); f.gnd((-0.6, y - 2))
    f.cap((-0.6, y), (2.4, y), "C_S", gap=0.6)
    f.dot((2.4, y)); f.switch((2.4, y), (2.4, y - 2)); f.text((2.9, y - 1), "φ_1", "right", gap=0.15); f.gnd((2.4, y - 2))
    f.switch((2.4, y), (4.6, y)); f.text((3.5, y + 0.5), "φ_2", "top", gap=0.2)
    f.wire((4.6, y), oa.inv); xn = 5.2; f.dot((xn, y))
    f.wire((xn, y), (xn, y + 1.9)); f.cap((xn, y + 1.9), (oa.out[0] + 0.5, y + 1.9), "C_F", gap=0.6)
    f.wire((oa.out[0] + 0.5, y + 1.9), (oa.out[0] + 0.5, oa.out[1])); f.dot((oa.out[0] + 0.5, oa.out[1]))
    f.wire(oa.out, (oa.out[0] + 1.3, oa.out[1])); f.term((oa.out[0] + 1.3, oa.out[1]), "v_{out}")
    f.wire(oa.ni, (oa.ni[0] - 0.4, oa.ni[1]), (oa.ni[0] - 0.4, oa.ni[1] - 0.7)); f.gnd((oa.ni[0] - 0.4, oa.ni[1] - 0.7))
    return f
