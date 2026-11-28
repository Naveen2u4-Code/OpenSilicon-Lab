"""Small drawing layer over schemdraw for the course's circuit figures.

Every helper takes absolute (x, y) points in schemdraw units (1 unit ~ 30 px on the page),
so a circuit is written the way it would be sketched on a grid: place the transistors,
then wire their pins together.

    f = Fig()
    m1 = f.nmos((0, 0), name="M_1")          # drain at (0, 0), gate on the left
    f.res((0, 3), m1.d, "R_D")               # resistor from (0, 3) down to the drain
    f.vdd((0, 3)); f.gnd(m1.s)
    f.save("assets/figs/a05/cs.svg")

Labels use schemdraw's math text: "R_D" is written as r"$R_D$" automatically by lab().
"""
import schemdraw
import schemdraw.elements as e
import schemdraw.dsp as dsp
import schemdraw.flow as flow
import schemdraw.logic as logic

schemdraw.use("svg")
schemdraw.svgconfig.text = "path"   # glyphs as paths: identical in every browser, no font needed

LW = 1.3
FS = 13
INK = "#1f2333"
ACC = "#5b5bd6"     # site accent, for signal arrows and annotations
NOTE = "#5d6275"


def registry():
    """FIGS, fig = registry(); then decorate each drawing function with
    @fig(name, (heading_tag, heading_text), alt_text, caption_html)."""
    figs = []

    def fig(name, anchor, alt, caption):
        def deco(fn):
            figs.append(dict(name=name, anchor=anchor, alt=alt, caption=caption, draw=fn))
            return fn
        return deco
    return figs, fig


def lab(s):
    """'R_D' -> '$R_D$'; strings already containing '$' or plain words are kept."""
    if s is None:
        return None
    if "$" in s:
        return s
    if any(c in s for c in "_^\\") or (len(s) == 1 and s.isalpha()):
        return "$" + s + "$"
    return s


class Pins:
    def __init__(self, el, **names):
        self.el = el
        for k, v in names.items():
            setattr(self, k, tuple(el.absanchors[v]) if isinstance(v, str) else v)


class Fig:
    def __init__(self, unit=2.0):
        self.d = schemdraw.Drawing(show=False)
        self.d.config(fontsize=FS, unit=unit, lw=LW, color=INK, margin=0.45)

    def add(self, el):
        self.d.add(el)
        return el

    # ---- wiring -------------------------------------------------------------------------
    def wire(self, *pts, color=None):
        for a, b in zip(pts, pts[1:]):
            ln = e.Line().at(a).to(b)
            if color:
                ln.color(color)
            self.add(ln)

    def dot(self, p):
        self.add(e.Dot(radius=0.09).at(p))

    def term(self, p, text=None, side="right"):
        t = self.add(e.Dot(open=True, radius=0.11).at(p))
        if text:
            self.text(p, text, side, gap=0.38)
        return t

    def text(self, p, s, side="right", gap=0.25, color=None, size=None):
        """Free text next to point p. side: right / left / top / bottom / center."""
        x, y = p
        off = {"right": (gap, 0), "left": (-gap, 0), "top": (0, gap), "bottom": (0, -gap), "center": (0, 0)}[side]
        ha = {"right": "left", "left": "right"}.get(side, "center")
        va = {"top": "bottom", "bottom": "top"}.get(side, "center")
        el = e.Label().at((x + off[0], y + off[1])).label(lab(s), loc="center", halign=ha, valign=va,
                                                         fontsize=size or FS, color=color or INK)
        self.add(el)

    def gnd(self, p):
        self.add(e.Ground(lead=False).at(p))

    def vdd(self, p, text="V_{DD}"):
        self.add(e.Vdd(lead=False).at(p).label(lab(text), fontsize=FS))

    # ---- two-terminal parts: drawn from p to q, label beside the middle ---------------------
    def _two(self, el, p, q, text, side, **kw):
        import math
        dx, dy = q[0] - p[0], q[1] - p[1]
        el = self.add(el.at(p).theta(math.degrees(math.atan2(dy, dx))).length(math.hypot(dx, dy)))
        if text:
            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            vertical = abs(q[0] - p[0]) < abs(q[1] - p[1])
            if side is None:
                side = "right" if vertical else "top"
            gap = kw.get("gap", 0.5 if vertical else 0.45)
            self.text((mx, my), text, side, gap=gap)
        return el

    def res(self, p, q, text=None, side=None, **kw):
        return self._two(e.Resistor(), p, q, text, side, **kw)

    def cap(self, p, q, text=None, side=None, **kw):
        return self._two(e.Capacitor(), p, q, text, side, **kw)

    def ind(self, p, q, text=None, side=None, **kw):
        return self._two(e.Inductor2(loops=3), p, q, text, side, **kw)

    def imp(self, p, q, text=None, side=None, **kw):
        """Generic impedance Z (IEC box)."""
        return self._two(e.ResistorIEC(), p, q, text, side, **kw)

    def diode(self, p, q, text=None, side=None, **kw):
        return self._two(e.Diode(), p, q, text, side, **kw)

    def vsrc(self, p, q, text=None, side=None, **kw):
        """Voltage source, + terminal at q (the end)."""
        kw.setdefault("gap", 0.85)
        return self._two(e.SourceV(), p, q, text, side, **kw)

    def vsin(self, p, q, text=None, side=None, **kw):
        kw.setdefault("gap", 0.85)
        return self._two(e.SourceSin(), p, q, text, side, **kw)

    def isrc(self, p, q, text=None, side=None, **kw):
        """Current source; the arrow points from p to q (current flows p -> q inside the source)."""
        kw.setdefault("gap", 0.85)
        return self._two(e.SourceI(), p, q, text, side, **kw)

    def cisrc(self, p, q, text=None, side=None, **kw):
        """Controlled (diamond) current source, arrow p -> q."""
        kw.setdefault("gap", 0.85)
        return self._two(e.SourceControlledI(), p, q, text, side, **kw)

    def cvsrc(self, p, q, text=None, side=None, **kw):
        kw.setdefault("gap", 0.85)
        return self._two(e.SourceControlledV(), p, q, text, side, **kw)

    def switch(self, p, q, text=None, side=None, **kw):
        return self._two(e.Switch(), p, q, text, side, **kw)

    def arrow(self, p, q, text=None, side="right", color=ACC, gap=0.2, at="mid"):
        """Signal/current arrow from p to q; the label sits beside its middle (at="mid") or its tail (at="tail")."""
        a = self.add(e.Arrow(headwidth=0.22, headlength=0.3).at(p).to(q).color(color))
        if text:
            m = p if at == "tail" else ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            self.text(m, text, side, gap=gap, color=color)
        return a

    # ---- transistors -----------------------------------------------------------------------
    def nmos(self, drain, gate="left", name=None):
        """NMOS with its drain at `drain`. Pins: .d (top), .s (bottom, 1.667 below), .g."""
        el = e.AnalogNFet().at(drain).theta(0)
        if gate == "left":
            el.reverse()
        self.add(el)
        p = Pins(el, d="drain", g="gate", s="source")
        if name:
            x, y = drain
            self.text((x + (0.35 if gate == "left" else -0.35), y - 0.6), name, "right" if gate == "left" else "left", gap=0)
        return p

    def pmos(self, source, gate="left", name=None):
        """PMOS with its source at `source`. Pins: .s (top), .d (bottom, 1.667 below), .g."""
        el = e.AnalogPFet().at(source).theta(0)
        if gate == "left":
            el.reverse()
        self.add(el)
        p = Pins(el, d="drain", g="gate", s="source")
        if name:
            x, y = source
            self.text((x + (0.35 if gate == "left" else -0.35), y - 1.05), name, "right" if gate == "left" else "left", gap=0)
        return p

    def nmos_h(self, left, gate="up", name=None):
        """Horizontal NMOS (a pass switch): drain at `left`, source 1.667 to the right, gate up or down."""
        el = e.AnalogNFet().at(left).theta(90)
        if gate == "down":
            el.reverse()
        self.add(el)
        p = Pins(el, d="drain", g="gate", s="source")
        p.l, p.r = p.d, p.s
        if name:
            self.text((left[0] + 0.55, left[1] + (-0.55 if gate == "up" else 0.55)), name, "center")
        return p

    def pmos_h(self, left, gate="up", name=None):
        """Horizontal PMOS: source at `left`, drain 1.667 to the right, gate up or down."""
        el = e.AnalogPFet().at(left).theta(90)
        if gate == "down":
            el.reverse()
        self.add(el)
        p = Pins(el, d="drain", g="gate", s="source")
        p.l, p.r = p.s, p.d
        if name:
            self.text((left[0] + 1.1, left[1] + (-0.55 if gate == "up" else 0.55)), name, "center")
        return p

    def inv(self, at, left=False):
        """Logic inverter symbol starting at `at`. Pins: .i (input end), .o (output end)."""
        el = logic.Not().at(at)
        el = el.left() if left else el.right()
        self.add(el)
        return Pins(el, i="start", o="end")

    def nor2(self, at):
        el = self.add(logic.Nor(inputs=2).at(at).right())
        return Pins(el, a="in1", b="in2", o="out")

    def npn(self, base, name=None, flip=False):
        el = e.BjtNpn(circle=True).at(base).theta(0)
        if flip:
            el.reverse()
        self.add(el)
        p = Pins(el, c="collector", b="base", e="emitter")
        if name:
            x, y = base
            self.text((x + (1.75 if not flip else -0.25), y), name, "right" if not flip else "left", gap=0)
        return p

    def pnp(self, base, name=None, flip=False):
        el = e.BjtPnp(circle=True).at(base).theta(0)
        if flip:
            el.reverse()
        self.add(el)
        p = Pins(el, c="collector", b="base", e="emitter")
        if name:
            x, y = base
            self.text((x + (1.75 if not flip else -0.25), y), name, "right" if not flip else "left", gap=0)
        return p

    def opamp(self, at, flip=False, text=None):
        """Op-amp with its inverting input (-) on top unless flip. Pins: .inv, .ni, .out."""
        el = e.Opamp(leads=True).at(at).right()
        if flip:
            el.flip()
        self.add(el)
        a = el.absanchors
        inv, ni = (a["in1"], a["in2"])
        p = Pins(el, out="out")
        p.inv, p.ni = tuple(inv), tuple(ni)
        if text:
            self.text((a["center"][0], a["center"][1] - 1.35), text, "center")
        return p

    # ---- blocks (feedback and signal-flow diagrams) ------------------------------------------
    def box(self, center, w, h, text, fill="#eef0fb"):
        x, y = center
        el = self.add(e.Rect(corner1=(x - w / 2, y - h / 2), corner2=(x + w / 2, y + h / 2)).at((0, 0)).theta(0).fill(fill))
        self.text(center, text, "center")
        return {"l": (x - w / 2, y), "r": (x + w / 2, y), "t": (x, y + h / 2), "b": (x, y - h / 2)}

    def summer(self, center, r=0.4, signs=None):
        """Summing junction. signs: dict side -> '+'/'-' with side in l, r, t, b."""
        x, y = center
        self.add(flow.Circle(r=r).anchor("center").at((x, y)))
        self.wire((x - r * 0.6, y), (x + r * 0.6, y))
        self.wire((x, y - r * 0.6), (x, y + r * 0.6))
        for side, sgn in (signs or {}).items():
            px, py = {"l": (x - r - 0.15, y + 0.3), "b": (x + 0.3, y - r - 0.15), "t": (x + 0.3, y + r + 0.15), "r": (x + r + 0.15, y + 0.3)}[side]
            self.text((px, py), sgn, "center", size=12)
        return {"l": (x - r, y), "r": (x + r, y), "t": (x, y + r), "b": (x, y - r)}

    def amp(self, at, text=None, size=1.6, flip=False):
        """Amplifier triangle with its input at `at`, pointing right (left if flip). Pins: .i, .o."""
        el = dsp.Amp().scale(size / 0.75).at(at).anchor("input")
        el = el.left() if flip else el.right()
        self.add(el)
        p = Pins(el, i="input", o="out")
        if text:
            cx = (p.i[0] + p.o[0]) / 2 - (0.15 if not flip else -0.15)
            self.text((cx, at[1]), text, "center", size=12)
        return p

    def save(self, path):
        self.d.save(path)
