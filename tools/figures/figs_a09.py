"""A09 · Feedback and stability."""
from schem import Fig, registry, NOTE, INK

FIGS, fig = registry()


def flow(f, p, q, text=None, side="top"):
    f.arrow(p, q, text, side, color=INK, gap=0.25)


@fig("fb_system", ("h4", "Four parts"),
     "Negative-feedback block diagram: input X enters a subtractor, the error drives the forward amplifier A1 to give output Y; Y is sensed and scaled by the feedback network K, and KY is subtracted from X.",
     "The negative-feedback system: Y/X = A<sub>1</sub>/(1 + KA<sub>1</sub>), and KA<sub>1</sub> is the loop gain.")
def fb_system():
    f = Fig()
    s = f.summer((0, 0), signs={"l": "+", "b": "−"})
    flow(f, (-2.2, 0), s["l"], "X", "top")
    a = f.box((2.6, 0), 1.6, 1.1, "A_1")
    flow(f, s["r"], a["l"], "E", "top")
    f.wire(a["r"], (4.8, 0)); f.dot((4.8, 0)); flow(f, (4.8, 0), (6.4, 0), "Y", "top")
    k = f.box((2.6, -2.2), 1.6, 1.1, "K")
    f.wire((4.8, 0), (4.8, -2.2)); flow(f, (4.8, -2.2), k["r"])
    f.wire(k["l"], (0, -2.2)); flow(f, (0, -2.2), s["b"]); f.text((0, -1.3), "KY", "left", gap=0.25)
    f.text((4.95, -1.1), "sense", "right", gap=0, color=NOTE, size=11)
    return f


@fig("loop_gain", ("h4", "Computing the loop gain"),
     "Loop-gain measurement: the input X is set to zero and the loop is broken at the amplifier input; a test signal Vt drives A1, goes round through K and the subtractor, and returns as VF at the break.",
     "Computing the loop gain: set X = 0, break the loop, inject V<sub>t</sub> and follow it round: loop gain = −V<sub>F</sub>/V<sub>t</sub>.")
def loop_gain():
    f = Fig()
    s = f.summer((0, 0), signs={"l": "+", "b": "−"})
    flow(f, (-2.0, 0), s["l"], "X = 0", "top")
    f.wire(s["r"], (1.1, 0)); f.term((1.1, 0), "V_F", "bottom")
    f.term((1.9, 0), "V_t", "bottom"); flow(f, (1.9, 0), (3.0, 0))
    f.text((1.5, 0.55), "break", "center", color=NOTE, size=11)
    a = f.box((3.8, 0), 1.6, 1.1, "A_1")
    f.wire(a["r"], (5.8, 0)); f.dot((5.8, 0))
    k = f.box((3.8, -2.2), 1.6, 1.1, "K")
    f.wire((5.8, 0), (5.8, -2.2)); flow(f, (5.8, -2.2), k["r"])
    f.wire(k["l"], (0, -2.2)); flow(f, (0, -2.2), s["b"])
    return f


def port_in(f, x, y, kind):
    """Input port with Rin; kind 'v' (voltage) or 'i' (current)."""
    f.term((x, y + 1.2)); f.term((x, y - 1.2))
    f.wire((x, y + 1.2), (x + 1.2, y + 1.2)); f.wire((x, y - 1.2), (x + 1.2, y - 1.2))
    f.res((x + 1.2, y + 1.2), (x + 1.2, y - 1.2), "R_{in}")
    if kind == "v":
        f.text((x - 0.3, y + 0.7), "+", "center"); f.text((x - 0.45, y), "v_{in}", "left", gap=0); f.text((x - 0.3, y - 0.7), "−", "center")
    else:
        f.arrow((x + 0.15, y + 1.55), (x + 0.95, y + 1.55), "i_{in}", "top")


def port_out_v(f, x, y, text):
    f.cvsrc((x + 4.4, y - 1.2), (x + 4.4, y + 1.2), text, "left", gap=0.9)
    f.res((x + 4.4, y + 1.2), (x + 6.4, y + 1.2), "R_{out}")
    f.wire((x + 4.4, y - 1.2), (x + 6.8, y - 1.2)); f.wire((x + 6.4, y + 1.2), (x + 6.8, y + 1.2))
    f.term((x + 6.8, y + 1.2)); f.term((x + 6.8, y - 1.2))


def port_out_i(f, x, y, text):
    f.cisrc((x + 4.4, y + 1.2), (x + 4.4, y - 1.2), text, "left", gap=0.9)
    f.res((x + 6.0, y + 1.2), (x + 6.0, y - 1.2), "R_{out}")
    f.wire((x + 4.4, y + 1.2), (x + 6.8, y + 1.2)); f.wire((x + 4.4, y - 1.2), (x + 6.8, y - 1.2))
    f.dot((x + 6.0, y + 1.2)); f.dot((x + 6.0, y - 1.2))
    f.term((x + 6.8, y + 1.2)); f.term((x + 6.8, y - 1.2))


@fig("amp_types", ("h4", "Four amplifier types"),
     "Two-port models of the four amplifier types: voltage amplifier with a controlled voltage source Av vin and series Rout; transimpedance amplifier with Rm iin; transconductance amplifier with a controlled current source Gm vin and parallel Rout; current amplifier with Ai iin.",
     "The four amplifier types as two-ports. Ideal values: voltage (R<sub>in</sub> = ∞, R<sub>out</sub> = 0), transimpedance (0, 0), transconductance (∞, ∞), current (0, ∞).")
def amp_types():
    f = Fig()
    cells = [(0, 0, "v", "v", "A_v v_{in}", "voltage"), (10.8, 0, "i", "v", "R_m i_{in}", "transimpedance"),
             (0, -4.6, "v", "i", "G_m v_{in}", "transconductance"), (10.8, -4.6, "i", "i", "A_i i_{in}", "current")]
    for x, y, ki, ko, txt, name in cells:
        port_in(f, x, y, ki)
        (port_out_v if ko == "v" else port_out_i)(f, x, y, txt)
        f.text((x + 3.4, y - 1.95), name, "center", color=NOTE, size=11)
    return f


@fig("sense_return", ("h4", "Sensing and returning"),
     "How the feedback network K connects. Top row, at the output: in parallel with the load RL to sense a voltage, in series with RL to sense a current. Bottom row, at the input: in series with the source to return a voltage, in parallel with the source to return a current.",
     "Sensing (top): K in parallel with the output senses a voltage, in series senses a current. Returning (bottom): K in series with the input returns a voltage, in parallel returns a current.")
def sense_return():
    f = Fig()

    def amp_box(c):
        return f.box(c, 1.4, 2.6, "A_1")

    # sense voltage: shunt at the output
    b = amp_box((0, 0)); r = 0.7
    f.wire((r, 0.9), (4.6, 0.9)); f.wire((r, -0.9), (4.6, -0.9))
    f.res((2.4, 0.9), (2.4, -0.9), "R_L"); f.dot((2.4, 0.9)); f.dot((2.4, -0.9))
    f.imp((4.6, 0.9), (4.6, -0.9), "K")
    f.text((2.3, -1.7), "sense V: shunt", "center", color=NOTE, size=11)
    # sense current: series at the output
    x = 7.4
    amp_box((x, 0))
    f.imp((x + r, 0.9), (x + 2.8, 0.9), "K"); f.wire((x + 2.8, 0.9), (x + 3.6, 0.9))
    f.res((x + 3.6, 0.9), (x + 3.6, -0.9), "R_L"); f.wire((x + 3.6, -0.9), (x + r, -0.9))
    f.text((x + 2.3, -1.7), "sense I: series", "center", color=NOTE, size=11)
    # return voltage: series at the input
    y = -4.0
    amp_box((4.4, y))
    f.vsrc((0, y - 0.9), (0, y + 0.9), "v_s", "left")
    f.imp((0, y + 0.9), (2.2, y + 0.9), "K"); f.wire((2.2, y + 0.9), (4.4 - r, y + 0.9)); f.wire((0, y - 0.9), (4.4 - r, y - 0.9))
    f.text((2.2, y - 1.7), "return V: series", "center", color=NOTE, size=11)
    # return current: shunt at the input
    x = 7.4
    amp_box((x + 4.4, y))
    f.isrc((x, y - 0.9), (x, y + 0.9), "i_s", "left")
    f.wire((x, y + 0.9), (x + 4.4 - r, y + 0.9)); f.wire((x, y - 0.9), (x + 4.4 - r, y - 0.9))
    f.imp((x + 2.0, y + 0.9), (x + 2.0, y - 0.9), "K"); f.dot((x + 2.0, y + 0.9)); f.dot((x + 2.0, y - 0.9))
    f.text((x + 2.2, y - 1.7), "return I: shunt", "center", color=NOTE, size=11)
    return f


def two_stage(f, cc=True, rz=False, big_c1=False):
    f.cisrc((0, 2.6), (0, 0), "g_{m1}v_{in}", "left", gap=0.9)
    f.res((1.8, 2.6), (1.8, 0), "R_1"); f.cap((3.4, 2.6), (3.4, 0), "C_1 (large)" if big_c1 else "C_1")
    f.wire((0, 2.6), (3.4, 2.6)); f.dot((1.8, 2.6)); f.text((0.9, 2.6), "v_1", "top", gap=0.25)
    x = 7.6
    f.cisrc((x, 2.6), (x, 0), "g_{m2}v_1", "left", gap=0.9)
    f.res((x + 1.8, 2.6), (x + 1.8, 0), "R_2"); f.cap((x + 3.4, 2.6), (x + 3.4, 0), "C_L")
    f.wire((x, 2.6), (x + 4.6, 2.6)); f.dot((x + 1.8, 2.6)); f.dot((x + 3.4, 2.6)); f.term((x + 4.6, 2.6), "v_{out}")
    f.wire((0, 0), (x + 3.4, 0)); f.gnd((5.5, 0)); f.dot((5.5, 0))
    for xx in (1.8, 3.4, x, x + 1.8):
        f.dot((xx, 0))
    if cc:
        f.dot((3.4, 2.6)); f.dot((x, 2.6))
        f.wire((3.4, 2.6), (3.4, 4.0))
        if rz:
            f.res((3.4, 4.0), (5.5, 4.0), "R_z"); f.cap((5.5, 4.0), (x, 4.0), "C_c")
        else:
            f.cap((3.4, 4.0), (x, 4.0), "C_c")
        f.wire((x, 4.0), (x, 2.6))


@fig("dominant_pole", ("h4", "Dominant-pole compensation"),
     "Small-signal model of a two-stage amplifier: first stage gm1 vin into R1 and C1, second stage gm2 v1 into R2 and CL; C1 is made large so that its pole dominates.",
     "Dominant-pole compensation on the two-stage model: make C<sub>1</sub> large so ω<sub>p1</sub> = 1/(R<sub>1</sub>C<sub>1</sub>) sits far below ω<sub>p2</sub>.")
def dominant_pole():
    f = Fig(); two_stage(f, cc=False, big_c1=True); return f


@fig("miller_comp", ("h4", "Miller compensation and pole splitting"),
     "Two-stage amplifier model with a Miller compensation capacitor Cc connected across the second stage, from the first stage's output v1 to the output.",
     "Miller compensation: C<sub>c</sub> across the inverting second stage splits the poles: ω<sub>p1</sub> ≈ 1/(g<sub>m2</sub>R<sub>2</sub>R<sub>1</sub>C<sub>c</sub>), ω<sub>p2</sub> ≈ g<sub>m2</sub>/C<sub>L</sub>.")
def miller_comp():
    f = Fig(); two_stage(f, cc=True); return f


@fig("rhp_zero", ("h4", "The right-half-plane zero"),
     "Two-stage amplifier model with a nulling resistor Rz in series with the Miller capacitor Cc.",
     "A resistor R<sub>z</sub> in series with C<sub>c</sub> moves the zero to 1/(C<sub>c</sub>(1/g<sub>m2</sub> − R<sub>z</sub>)); R<sub>z</sub> = 1/g<sub>m2</sub> cancels it.")
def rhp_zero():
    f = Fig(); two_stage(f, cc=True, rz=True); return f
