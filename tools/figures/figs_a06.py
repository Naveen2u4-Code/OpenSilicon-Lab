"""A06 · Current mirrors and biasing."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


def iref(f, top, bottom, text="I_{REF}"):
    f.isrc(top, bottom, text, "left"); f.vdd(top)


def out_current(f, top, y_term, text="I_{out}"):
    f.wire(top, (top[0], y_term)); f.term((top[0], y_term), "V_{out}", "top")
    f.arrow((top[0] + 0.45, y_term - 0.2), (top[0] + 0.45, y_term - 1.0), text, "right")


def nmos_mirror(f, x=0.0, dx=2.8, names=("M_1", "M_2")):
    """Simple NMOS mirror: M1 diode-connected at x, M2 at x+dx. Returns (m1, m2, diode_node)."""
    m1 = f.nmos((x, 0), gate="right", name=names[0]); m2 = f.nmos((x + dx, 0), gate="left", name=names[1])
    mid = x + dx / 2
    f.wire(m1.g, m2.g); f.dot((mid, m1.g[1]))
    f.wire(m1.d, (x, 0.5)); f.dot((x, 0.5)); f.wire((x, 0.5), (mid, 0.5), (mid, m1.g[1]))
    f.gnd(m1.s); f.gnd(m2.s)
    return m1, m2, (x, 0.5)


@fig("divider_bias", ("h4", "Why not a resistor divider?"),
     "A transistor M1 biased by a resistor divider R1, R2 from VDD; its drain current ID feeds a load.",
     "Biasing by a divider: I<sub>D</sub> depends on V<sub>TH</sub>, mobility, temperature and V<sub>DD</sub>, all of which move.")
def divider_bias():
    f = Fig()
    m = f.nmos((0, 0), name="M_1"); f.gnd(m.s)
    gx = -2.4
    f.wire(m.g, (gx, m.g[1])); f.dot((gx, m.g[1]))
    f.res((gx, 2.8), (gx, m.g[1]), "R_1", "left"); f.vdd((gx, 2.8))
    f.res((gx, m.g[1]), (gx, -3.6), "R_2", "left"); f.gnd((gx, -3.6))
    f.wire(m.d, (0, 1.4)); f.text((0, 1.4), "to the load", "top", gap=0.12, color=NOTE, size=11)
    f.arrow((0.45, 1.2), (0.45, 0.3), "I_D", "right")
    return f


@fig("bias_distribution", ("h4", "Copy a good current instead"),
     "One reference current IREF into a diode-connected transistor MB whose gate line biases three output transistors M1, M2 and M3, each sinking a copy of the reference current.",
     "One reference I<sub>REF</sub> and one diode-connected M<sub>B</sub> set the gate line; every transistor on that line copies the current, scaled by its W/L.")
def bias_distribution():
    f = Fig()
    mb = f.nmos((0, 0), gate="right", name="M_B"); iref(f, (0, 3.0), (0, 0.5))
    f.wire(mb.d, (0, 0.5)); f.dot((0, 0.5)); f.wire((0, 0.5), (1.4, 0.5), (1.4, mb.g[1])); f.dot((1.4, mb.g[1]))
    xs = (3.2, 5.4, 7.6)
    f.wire(mb.g, (xs[-1] - 0.917, mb.g[1]))
    for i, x in enumerate(xs):
        m = f.nmos((x, 0), gate="left", name="M_%d" % (i + 1)); f.dot((x - 0.917, mb.g[1])) if i < 2 else None
        f.wire(m.d, (x, 1.3)); f.arrow((x + 0.4, 1.3), (x + 0.4, 0.4), "I_%d" % (i + 1), "right")
    f.gnd(mb.s)
    for x in xs:
        f.gnd((x, mb.s[1]))
    return f


@fig("simple_mirror", ("h4", "The copy"),
     "Simple NMOS current mirror: IREF flows into diode-connected M1; M2 shares its gate and sinks Iout from the output.",
     "The simple mirror: M<sub>1</sub> turns I<sub>REF</sub> into V<sub>GS</sub>; M<sub>2</sub> copies it, I<sub>out</sub> = I<sub>REF</sub>(W/L)<sub>2</sub>/(W/L)<sub>1</sub>.")
def simple_mirror():
    f = Fig()
    m1, m2, _ = nmos_mirror(f)
    iref(f, (0, 3.0), (0, 0.5)); out_current(f, m2.d, 1.6)
    return f


@fig("pmos_mirror", ("h4", "PMOS mirrors"),
     "PMOS current mirror: sources at VDD, M1 diode-connected with IREF flowing out of its drain to ground, M2 sourcing Iout into a load.",
     "A PMOS mirror sources current into a load; NMOS mirrors sink it.")
def pmos_mirror():
    f = Fig()
    m1 = f.pmos((0, 0), gate="right", name="M_1"); m2 = f.pmos((2.8, 0), gate="left", name="M_2")
    f.wire((0, 0), (2.8, 0)); f.wire((1.4, 0), (1.4, 0.6)); f.vdd((1.4, 0.6)); f.dot((1.4, 0))
    f.wire(m1.g, m2.g); f.dot((1.4, m1.g[1]))
    f.dot((0, -2.1)); f.wire(m1.d, (0, -2.1)); f.wire((0, -2.1), (1.4, -2.1), (1.4, m1.g[1]))
    f.isrc((0, -2.1), (0, -4.5), "I_{REF}", "left"); f.gnd((0, -4.5))
    f.wire(m2.d, (2.8, -2.6)); f.term((2.8, -2.6), "to load", "bottom")
    f.arrow((3.25, -1.8), (3.25, -2.6), "I_{out}", "right")
    return f


@fig("cascode_source", ("h4", "Cascode current source"),
     "Cascode current source: mirror M1, M2 with a common-gate transistor M4 stacked on M2, its gate at bias Vb; the output is M4's drain.",
     "Cascode current source: M<sub>4</sub> holds M<sub>2</sub>'s drain still, so R<sub>out</sub> ≈ g<sub>m4</sub>r<sub>o4</sub>r<sub>o2</sub>.")
def cascode_source():
    f = Fig()
    m1, m2, _ = nmos_mirror(f)
    iref(f, (0, 3.0), (0, 0.5))
    m4 = f.nmos((2.8, 2.2), gate="right", name="M_4"); f.wire(m4.s, m2.d)
    f.wire(m4.g, (m4.g[0] + 0.9, m4.g[1])); f.text((m4.g[0] + 0.9, m4.g[1]), "V_b", "right")
    out_current(f, m4.d, 3.4)
    return f


@fig("cascode_mirror", ("h4", "Cascode mirror"),
     "Cascode current mirror: on the reference side M3 stacked on M1, both diode-connected; on the output side M4 stacked on M2; gates of M1 and M2 tied, gates of M3 and M4 tied.",
     "Cascode mirror: the diode-connected M<sub>3</sub> sets M<sub>4</sub>'s gate at 2V<sub>GS</sub>, so V<sub>DS2</sub> = V<sub>DS1</sub> and the copy is exact.")
def cascode_mirror():
    f = Fig()
    m1, m2, _ = nmos_mirror(f)
    m3 = f.nmos((0, 2.4), gate="right", name="M_3"); m4 = f.nmos((2.8, 2.4), gate="left", name="M_4")
    f.wire(m3.s, (0, 0.5)); f.wire(m4.s, m2.d)
    f.wire(m3.g, m4.g); f.dot((1.4, m3.g[1]))
    f.wire(m3.d, (0, 2.9)); f.dot((0, 2.9)); f.wire((0, 2.9), (1.4, 2.9), (1.4, m3.g[1]))
    iref(f, (0, 5.2), (0, 2.9)); out_current(f, m4.d, 4.0)
    return f


@fig("wide_swing", ("h4", "Wide-swing cascode"),
     "Wide-swing cascode mirror: M1 and M2 share a gate taken from the top of the reference branch; cascodes M3 and M4 have their gates at a separate bias Vb equal to VTH plus two overdrives.",
     "Wide-swing cascode: the cascode gates sit at V<sub>b</sub> = V<sub>TH</sub> + 2V<sub>ov</sub>, so the output only needs 2V<sub>ov</sub> to stay saturated.")
def wide_swing():
    f = Fig()
    m1 = f.nmos((0, 0), gate="right", name="M_1"); m2 = f.nmos((2.8, 0), gate="left", name="M_2")
    f.wire(m1.g, m2.g); f.dot((1.4, m1.g[1])); f.gnd(m1.s); f.gnd(m2.s)
    m3 = f.nmos((0, 2.4), gate="right", name="M_3"); m4 = f.nmos((2.8, 2.4), gate="left", name="M_4")
    f.wire(m3.s, m1.d); f.wire(m4.s, m2.d)
    f.wire(m3.g, m4.g); f.dot((1.4, m3.g[1])); f.wire((1.4, m3.g[1]), (1.4, 1.9)); f.term((1.4, 1.9), "V_b", "top")
    # M1/M2 gates are driven from the top of the reference branch (M3's drain)
    f.wire(m3.d, (0, 2.9)); f.dot((0, 2.9)); f.wire((0, 2.9), (-1.1, 2.9), (-1.1, -2.8), (1.4, -2.8), (1.4, m1.g[1]))
    iref(f, (0, 5.2), (0, 2.9)); out_current(f, m4.d, 4.0)
    return f


@fig("wilson", ("h4", "Wilson mirror"),
     "Wilson current mirror: IREF into the drain of M1, which drives the gate of output transistor M3; M3's source feeds diode-connected M2, whose gate also drives M1.",
     "Wilson mirror: feedback through M<sub>1</sub> holds the output current, R<sub>out</sub> ≈ g<sub>m</sub>r<sub>o</sub><sup>2</sup>/2.")
def wilson():
    f = Fig()
    m1 = f.nmos((0, 0), gate="right", name="M_1"); m2 = f.nmos((2.8, 0), gate="left", name="M_2")
    f.wire(m1.g, m2.g); f.dot((1.4, m1.g[1]))
    f.gnd(m1.s); f.gnd(m2.s)
    m3 = f.nmos((2.8, 2.4), gate="left", name="M_3")
    f.wire(m3.s, m2.d); f.dot((2.8, 0.4)); f.wire((2.8, 0.4), (1.4, 0.4), (1.4, m1.g[1]))
    f.wire(m1.d, (0, m3.g[1])); f.dot((0, m3.g[1])); f.wire((0, m3.g[1]), m3.g)
    iref(f, (0, 3.6), (0, m3.g[1])); out_current(f, m3.d, 3.6)
    return f


@fig("beta_multiplier", ("h4", "Beta multiplier"),
     "Beta-multiplier reference: NMOS M1 diode-connected and M2, K times wider, with resistor RS in M2's source; a PMOS mirror M3, M4 on top forces equal currents in both branches.",
     "Beta multiplier: the PMOS mirror forces equal currents; the K× wider M<sub>2</sub> with R<sub>S</sub> then fixes I = 2/(μ<sub>n</sub>C<sub>ox</sub>(W/L)R<sub>S</sub><sup>2</sup>)·(1 − 1/√K)<sup>2</sup>.")
def beta_multiplier():
    f = Fig()
    m1 = f.nmos((0, 0), gate="right", name="M_1"); m2 = f.nmos((3.0, 0), gate="left", name="M_2")
    f.wire(m1.g, m2.g); f.dot((1.2, m1.g[1]))
    f.wire(m1.d, (0, 0.6)); f.dot((0, 0.6)); f.wire((0, 0.6), (1.2, 0.6), (1.2, m1.g[1]))
    f.text((3.4, -0.9), "×K", "right", gap=0, color=NOTE, size=11)
    f.gnd(m1.s); f.res(m2.s, (3.0, -3.8), "R_S"); f.gnd((3.0, -3.8))
    m3 = f.pmos((0, 3.6), gate="right", name="M_3"); m4 = f.pmos((3.0, 3.6), gate="left", name="M_4")
    f.wire((0, 3.6), (3.0, 3.6)); f.wire((1.5, 3.6), (1.5, 4.1)); f.vdd((1.5, 4.1)); f.dot((1.5, 3.6))
    f.wire(m3.g, m4.g); f.dot((1.8, m3.g[1]))
    f.wire(m3.d, (0, 0.6)); f.wire(m4.d, m2.d)
    f.dot((3.0, 1.2)); f.wire((3.0, 1.2), (1.8, 1.2), (1.8, m3.g[1]))
    return f


@fig("bjt_mirror", ("h4", "Bipolar mirrors"),
     "Bipolar current mirror: IREF into diode-connected Q1, whose base drives Q2; Q2's collector sinks Iout. Emitter areas set the ratio.",
     "Bipolar mirror: emitter area plays the role of W/L; both base currents come from the reference side.")
def bjt_mirror():
    f = Fig()
    q1 = f.npn((0, 0), name="Q_1", flip=True); q2 = f.npn((2.8, 0), name="Q_2")
    f.wire(q1.b, q2.b); mid = ((q1.b[0] + q2.b[0]) / 2, 0); f.dot(mid)
    f.wire(q1.c, (q1.c[0], 1.4)); f.dot((q1.c[0], 1.4)); f.wire((q1.c[0], 1.4), (mid[0], 1.4), mid)
    f.isrc((q1.c[0], 3.8), (q1.c[0], 1.4), "I_{REF}", "left"); f.vdd((q1.c[0], 3.8))
    f.wire(q1.e, (q1.e[0], -1.4), (q2.e[0], -1.4), q2.e); f.dot((mid[0], -1.4)); f.gnd((mid[0], -1.4))
    out_current(f, q2.c, 2.1)
    return f


@fig("unit_scaling", ("h4", "Scale width, not length"),
     "A 1 to 2 mirror built from identical unit transistors: one unit M1 on the reference side, two units M2a and M2b in parallel on the output side.",
     "A 1:2 mirror from identical units: two copies of M<sub>1</sub> in parallel, not one transistor of double width or a different length.")
def unit_scaling():
    f = Fig()
    m1 = f.nmos((0, 0), gate="right", name="M_1"); iref(f, (0, 3.0), (0, 0.5))
    f.wire(m1.d, (0, 0.5)); f.dot((0, 0.5)); f.wire((0, 0.5), (1.3, 0.5), (1.3, m1.g[1])); f.dot((1.3, m1.g[1]))
    a = f.nmos((3.0, 0), gate="left", name="M_{2a}"); b = f.nmos((5.6, 0), gate="left", name="M_{2b}")
    f.wire(m1.g, b.g); f.dot(a.g)
    f.gnd(m1.s); f.gnd(a.s); f.gnd(b.s)
    f.wire(a.d, (3.0, 0.9), (5.6, 0.9), b.d); f.dot((4.3, 0.9)); f.wire((4.3, 0.9), (4.3, 1.8)); f.term((4.3, 1.8), "V_{out}", "top")
    f.arrow((4.75, 1.6), (4.75, 1.0), "2I_{REF}", "right")
    return f


@fig("common_centroid", ("h4", "Layout"),
     "Layout floor plan of a matched pair: units arranged D A B B A D, with dummy devices D at both ends, so A and B share a common centroid.",
     "Common-centroid layout ABBA with dummies (D) at the ends: a linear gradient across the row affects A and B equally.")
def common_centroid():
    f = Fig()
    fills = {"A": "#dce6fb", "B": "#fde4d2", "D": "#ececf2"}
    for i, u in enumerate("DABBAD"):
        f.box((i * 1.5, 0), 1.3, 1.6, u, fill=fills[u])
    f.arrow((-0.6, -1.4), (8.1, -1.4), "gradient", "bottom", color=NOTE)
    f.text((3.75, 1.15), "×", "center", color="#c0392b", size=14)
    f.text((3.75, 1.55), "common centroid", "top", gap=0.05, color=NOTE, size=11)
    return f
