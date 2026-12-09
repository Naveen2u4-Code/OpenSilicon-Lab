"""A15 · Oversampling converters."""
from schem import Fig, registry, NOTE

FIGS, fig = registry()


@fig("sd1", ("h4", "Put the quantiser in a loop"),
     "First-order sigma-delta modulator: the input u minus the fed-back output v goes to an integrator, then to a one-bit quantiser clocked at fs, whose output v returns through a one-bit DAC.",
     "First-order sigma-delta modulator. The integrator adds up the difference between input and output.")
def sd1():
    f = Fig()
    f.term((-1.6, 0), "u", "left")
    s = f.summer((0, 0), signs={"l": "+", "b": "−"}); f.arrow((-1.5, 0), s["l"])
    i = f.box((2.9, 0), 2.6, 1.3, "integrator"); f.arrow(s["r"], i["l"])
    q = f.box((7.0, 0), 2.6, 1.3, "quantiser"); f.arrow(i["r"], q["l"]); f.text((5.0, 0), "x", "top", gap=0.2)
    f.wire((7.0, 1.5), q["t"]); f.text((7.0, 1.5), "f_S", "top", gap=0.3)
    f.wire(q["r"], (10.4, 0)); f.term((10.4, 0), "v (bits)", "right"); f.dot((9.4, 0))
    d = f.box((4.8, -2.3), 2.6, 1.3, "1-bit DAC"); f.wire((9.4, 0), (9.4, -2.3), d["r"])
    f.wire(d["l"], (0, -2.3)); f.arrow((0, -2.3), s["b"])
    return f


@fig("sd2", ("h4", "Second order"),
     "Second-order sigma-delta modulator: two integrators in cascade, each with a gain of one half, then a quantiser; the output v is subtracted at the input of both integrators.",
     "Second-order modulator with two delaying integrators of gain ½. The output is subtracted at both.")
def sd2():
    f = Fig()
    f.term((-1.6, 0), "u", "left")
    s = f.summer((0, 0), signs={"l": "+", "b": "−"}); f.arrow((-1.5, 0), s["l"])
    a = f.box((2.4, 0), 2.0, 1.3, "½ Σ"); f.arrow(s["r"], a["l"])
    t = f.summer((5.6, 0), signs={"l": "+", "b": "−"}); f.arrow(a["r"], t["l"]); f.text((4.2, 0), "x_1", "top", gap=0.2)
    b = f.box((8.0, 0), 2.0, 1.3, "½ Σ"); f.arrow(t["r"], b["l"])
    q = f.box((11.9, 0), 2.6, 1.3, "quantiser"); f.arrow(b["r"], q["l"]); f.text((9.8, 0), "x_2", "top", gap=0.2)
    f.wire(q["r"], (14.9, 0)); f.term((14.9, 0), "v", "right"); f.dot((14.0, 0))
    f.wire((14.0, 0), (14.0, -2.2), (0, -2.2)); f.arrow((0, -2.2), s["b"])
    f.dot((5.6, -2.2)); f.arrow((5.6, -2.2), t["b"])
    return f


@fig("scstage", ("h4", "The switched-capacitor stage"),
     "Switched-capacitor sigma-delta stage: on phi1 the capacitor CS samples the input with its right plate grounded; on phi2 its left plate is switched to the DAC output plus or minus VREF and its right plate to the inverting input of an op-amp with feedback capacitor CF.",
     "The A13 integrator with one change: in φ<sub>2</sub> the left plate goes to ±V<sub>REF</sub> instead of ground. That subtracts v, so C<sub>S</sub> is sampler, DAC and subtractor at once.")
def scstage():
    f = Fig()
    f.term((-0.4, 0), "v_{in}", "left"); f.wire((-0.4, 0), (0, 0))
    f.switch((0, 0), (2.0, 0)); f.text((1.0, 0.5), "φ_1", "top", gap=0.2)
    f.dot((2.4, 0)); f.wire((2.0, 0), (2.4, 0))
    f.switch((2.4, 0), (2.4, -2.0)); f.text((2.0, -1.0), "φ_2", "left", gap=0.1)
    f.term((2.4, -2.1), "±V_{REF}", "bottom")
    f.cap((2.4, 0), (4.8, 0), "C_S", gap=0.6)
    f.dot((4.8, 0)); f.switch((4.8, 0), (4.8, -2.0)); f.text((5.35, -1.0), "φ_1", "right", gap=0.1); f.gnd((4.8, -2.0))
    f.switch((4.8, 0), (6.8, 0)); f.text((5.8, 0.5), "φ_2", "top", gap=0.2)
    o = f.opamp((8.0, -0.62)); f.wire((6.8, 0), o.inv); f.dot((7.2, 0)); f.gnd(o.ni)
    f.wire((7.2, 0), (7.2, 1.9)); f.cap((7.2, 1.9), (o.out[0], 1.9), "C_F", gap=0.6); f.wire((o.out[0], 1.9), o.out)
    f.dot(o.out); f.wire(o.out, (o.out[0] + 1.2, o.out[1])); f.term((o.out[0] + 1.2, o.out[1]), "v_{out}", "right")
    return f


@fig("cic", ("h4", "The CIC filter"),
     "Third-order CIC decimator: three accumulators at the fast clock, a block keeping one sample in R, and three differentiators at the slow clock.",
     "A third-order CIC filter: three integrators at f<sub>S</sub>, then keep one sample in R, then three differentiators. Only adders and registers.")
def cic():
    f = Fig()
    f.term((-1.2, 0), "bits", "left")
    x, prev = 0.8, (-1.1, 0)
    for t, fill in (("Σ", "#eef0fb"),) * 3 + (("↓ R", "#fdebd8"),) + (("Δ", "#eef0fb"),) * 3:
        b = f.box((x, 0), 1.3, 1.2, t, fill=fill); f.arrow(prev, b["l"]); prev = b["r"]; x += 2.2
    f.arrow(prev, (prev[0] + 1.1, 0)); f.text((prev[0] + 1.1, 0), "words", "right", gap=0.2)
    f.text((3.0, -0.8), "fast clock", "bottom", gap=0.1, color=NOTE, size=11)
    f.text((11.8, -0.8), "slow clock", "bottom", gap=0.1, color=NOTE, size=11)
    return f
