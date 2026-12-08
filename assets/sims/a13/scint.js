/* A13 · Switched-capacitor integrator, stepped one clock phase at a time.
   phi1: CS samples vin. phi2: charge conservation at the op-amp's inverting input, op-amp gain A:
   vo = (CS vin + CF (1 + 1/A) vo_old) / (CF + (CS + CF)/A).  The output clips at +-0.9 V. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { vin: 0.1, cs: 1, cf: 4, a: 1000 }, st, timer = null;
    var fig = el("div", { style: "overflow-x:auto" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:215px", role: "img", "aria-label": "Integrator output over clock cycles" });
    var out = el("div");
    function reset() { st = { phase: 0, cyc: 0, q: 0, vo: 0, t: [0], v: [0], clip: false, moved: 0 }; }
    function step() {
      if (st.phase !== 1) { st.phase = 1; st.cyc += 1; st.q = s.cs * s.vin; }
      else {
        st.phase = 2;
        var vo = (st.q + s.cf * (1 + 1 / s.a) * st.vo) / (s.cf + (s.cs + s.cf) / s.a);
        st.clip = Math.abs(vo) > 0.9; vo = Math.max(-0.9, Math.min(0.9, vo));
        st.moved = vo - st.vo; st.vo = vo;
        st.t.push(st.cyc - 0.5, st.cyc - 0.5); st.v.push(st.v[st.v.length - 1], vo);
      }
      st.t.push(st.phase === 1 ? st.cyc - 0.5 : st.cyc); st.v.push(st.vo);
      if (st.cyc >= 40 && st.phase === 2) stop();
      render();
    }
    function sw(x1, y1, x2, y2, on, label, lx, ly) {
      var col = on ? P.css("--analog") : P.css("--ink-3"), ex = x2, ey = y2;
      if (!on) { if (y1 === y2) { ex = x2 - 5; ey = y2 - 18; } else { ex = x2 + 18; ey = y2 - 5; } }
      return "<line x1='" + x1 + "' y1='" + y1 + "' x2='" + ex + "' y2='" + ey + "' stroke='" + col + "' stroke-width='" + (on ? 4 : 2) + "'/><circle cx='" + x1 + "' cy='" + y1 + "' r='4' fill='" + col + "'/><circle cx='" + x2 + "' cy='" + y2 + "' r='4' fill='" + col + "'/>" +
        "<text x='" + lx + "' y='" + ly + "' fill='" + col + "' font-weight='700'>" + label + "</text>";
    }
    function draw() {
      var a = st.phase === 1, b = st.phase === 2, ink = P.css("--ink"), hot = P.css("--warn");
      function ln(d, c) { return "<path d='" + d + "' fill='none' stroke='" + (c || ink) + "' stroke-width='2'/>"; }
      function gnd(x, y) { return ln("M" + (x - 10) + " " + y + "h20 M" + (x - 6) + " " + (y + 5) + "h12 M" + (x - 2) + " " + (y + 10) + "h4"); }
      var csCol = a ? hot : ink, cfCol = b ? hot : ink;
      fig.innerHTML = "<svg viewBox='0 0 640 240' style='width:100%;min-width:480px;max-width:720px;display:block;margin:0 auto' font-family='var(--mono)' font-size='14' role='img' aria-label='Switched-capacitor integrator, phase " + st.phase + "'>" +
        "<text x='4' y='105' fill='" + ink + "'>vin</text>" + ln("M34 100H56") + sw(56, 100, 106, 100, a, "φ1", 72, 78) + ln("M106 100H176") + ln("M130 100V120") + sw(130, 120, 130, 165, b, "φ2", 98, 148) + ln("M130 165V178") + gnd(130, 178) +
        ln("M176 80V120 M188 80V120", csCol) + "<text x='172' y='70' fill='" + csCol + "'>CS</text>" + ln("M188 100H280") + ln("M230 100V120") + sw(230, 120, 230, 165, a, "φ1", 198, 148) + ln("M230 165V178") + gnd(230, 178) +
        sw(280, 100, 330, 100, b, "φ2", 296, 78) + ln("M330 100H400") + ln("M400 75L400 185L500 130Z") + "<text x='408' y='106' fill='" + ink + "'>−</text><text x='408' y='166' fill='" + ink + "'>+</text>" + ln("M400 160H375V178") + gnd(375, 178) +
        ln("M360 100V30H440 M452 30H540V130") + ln("M440 12V48 M452 12V48", cfCol) + "<text x='462' y='22' fill='" + cfCol + "'>CF</text>" + ln("M500 130H570") + "<text x='576' y='126' fill='" + ink + "'>vout</text><text x='576' y='146' fill='" + P.css("--analog") + "' font-weight='700'>" + st.vo.toFixed(3) + "</text></svg>";
    }
    function render() {
      draw();
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16, xm = Math.max(10, st.cyc);
      var mx = Math.max(0.12, Math.max.apply(null, st.v.map(Math.abs)) * 1.2);
      var f = P.frame(c, { x: L, y: 8, w: w, h: 162 }, { xr: [0, xm], yr: s.vin < 0 ? [-mx, mx * 0.15] : [-mx * 0.15, mx], xlabel: "clock cycle", ylabel: "VOUT (V)", yfmt: function (v) { return v.toFixed(2); } });
      var ideal = P.linspace(0, xm, 60);
      P.trace(c, f, ideal, ideal.map(function (x) { return s.vin * s.cs / s.cf * x; }), P.css("--ink-3"), 1.2, [5, 4]);
      P.trace(c, f, st.t, st.v, P.css("--analog"), 2.4);
      var msg = st.phase === 0 ? "Press <i>Next phase</i>. First φ<sub>1</sub> connects C<sub>S</sub> to the input." :
        st.phase === 1 ? "φ<sub>1</sub>: C<sub>S</sub> charges to v<sub>in</sub> and holds <b>" + P.si(st.q * 1e-12, "C") + "</b>. The op-amp keeps its output: C<sub>F</sub> is disconnected from C<sub>S</sub>." :
        "φ<sub>2</sub>: the left plate of C<sub>S</sub> is grounded, so its charge is pushed onto C<sub>F</sub>. The output moved by <b>" + P.si(st.moved, "V") + "</b>; the ideal step is v<sub>in</sub>C<sub>S</sub>/C<sub>F</sub> = " + P.si(s.vin * s.cs / s.cf, "V") + "." + (st.clip ? " The op-amp has reached its ±0.9 V output limit." : "");
      out.innerHTML = "<div class='readout'><span>cycle <b>" + st.cyc + "</b></span><span>phase <b>" + (st.phase ? "φ" + st.phase : "–") + "</b></span><span>C<sub>S</sub>/C<sub>F</sub> = <b>" + (s.cs / s.cf).toFixed(3) + "</b></span><span>equivalent R at 1 MHz <b>" + P.si(1 / (s.cs * 1e-12 * 1e6), "Ω") + "</b></span></div><p class='simnote'>" + msg + " The dashed line is the ideal integrator.</p>";
    }
    function stop() { if (timer) clearInterval(timer); timer = null; play.textContent = "Run"; }
    var play = el("button", { type: "button", class: "chip", text: "Run", onclick: function () {
      if (timer) { stop(); return; }
      if (st.cyc >= 40) reset();
      play.textContent = "Pause"; timer = setInterval(step, 350);
    } });
    var chips = el("div", { class: "chips" }, [
      el("button", { type: "button", class: "chip", text: "Next phase", onclick: function () { stop(); step(); } }), play,
      el("button", { type: "button", class: "chip", text: "Reset", onclick: function () { stop(); reset(); render(); } })
    ]);
    reset();
    root.appendChild(chips); root.appendChild(fig); root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("vin", -0.3, 0.3, 0.01, s.vin, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vin = v; render(); }),
      UI.slider("CS", 0.5, 4, 0.1, s.cs, function (v) { return v.toFixed(1) + " pF"; }, function (v) { s.cs = v; render(); }),
      UI.slider("CF", 1, 20, 0.5, s.cf, function (v) { return v.toFixed(1) + " pF"; }, function (v) { s.cf = v; render(); }),
      P.logSlider("op-amp gain A", 10, 1e5, s.a, function (v) { return String(Math.round(v)); }, function (v) { s.a = v; render(); })
    ]));
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="scint"]').forEach(init); });
})();
