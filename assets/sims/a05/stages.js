/* A05 · The basic MOS amplifier stages. Pick a stage, set the bias (ID, overdrive) and the resistors; the small-signal
   gain, input and output resistance follow from gm = 2 ID / Vov and ro = 1 / (lambda ID),
   with body effect neglected. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function par(a, b) { return (!isFinite(a)) ? b : (!isFinite(b)) ? a : a * b / (a + b); }

  var STAGES = {
    cs:   { name: "CS, resistor load", f: "A<sub>v</sub> = −g<sub>m</sub>(R<sub>D</sub> ‖ r<sub>o</sub>),  R<sub>in</sub> = ∞,  R<sub>out</sub> = R<sub>D</sub> ‖ r<sub>o</sub>",
      calc: function (m, s) { var ro = m.ro; return { av: -m.gm * par(s.rd, ro), rin: Infinity, rout: par(s.rd, ro) }; },
      note: "The gain is set by the voltage drop across R<sub>D</sub>: A<sub>v</sub> ≈ −2 I<sub>D</sub>R<sub>D</sub>/V<sub>ov</sub>. Raising R<sub>D</sub> raises the gain but lowers V<sub>DS</sub> until the transistor leaves saturation." },
    csd:  { name: "CS with degeneration R_S", f: "A<sub>v</sub> = −R<sub>D</sub> / (1/g<sub>m</sub> + R<sub>S</sub>)   (λ = 0),  R<sub>out</sub> ≈ R<sub>D</sub> ‖ [r<sub>o</sub>(1 + g<sub>m</sub>R<sub>S</sub>) + R<sub>S</sub>]",
      calc: function (m, s) { return { av: -s.rd / (1 / m.gm + s.rs), rin: Infinity, rout: par(s.rd, m.ro * (1 + m.gm * s.rs) + s.rs) }; },
      note: "R<sub>S</sub> trades gain for linearity and for a gain that depends less on g<sub>m</sub>: when g<sub>m</sub>R<sub>S</sub> ≫ 1, A<sub>v</sub> → −R<sub>D</sub>/R<sub>S</sub>. Looking into the drain, R<sub>S</sub> multiplies r<sub>o</sub> by (1 + g<sub>m</sub>R<sub>S</sub>)." },
    csi:  { name: "CS, current-source load", f: "A<sub>v</sub> = −g<sub>m1</sub>(r<sub>o1</sub> ‖ r<sub>o2</sub>),  R<sub>out</sub> = r<sub>o1</sub> ‖ r<sub>o2</sub>",
      calc: function (m) { return { av: -m.gm * par(m.ro, m.ro), rin: Infinity, rout: par(m.ro, m.ro) }; },
      note: "A PMOS current source replaces R<sub>D</sub>: high resistance without a large DC drop. The gain is half the intrinsic gain g<sub>m</sub>r<sub>o</sub> when both devices have the same r<sub>o</sub>." },
    cg:   { name: "Common gate", f: "A<sub>v</sub> = g<sub>m</sub>(R<sub>D</sub> ‖ r<sub>o</sub>) approx.,  R<sub>in</sub> = 1/g<sub>m</sub> (λ = 0),  R<sub>out</sub> ≈ R<sub>D</sub> ‖ r<sub>o</sub>(1 + g<sub>m</sub>R<sub>S</sub>)",
      calc: function (m, s) { return { av: m.gm * par(s.rd, m.ro), rin: 1 / m.gm, rout: par(s.rd, m.ro) }; },
      note: "Same gain magnitude as the CS stage but non-inverting, and a low input resistance 1/g<sub>m</sub>. Used where the input is a current, or to match a 50 Ω line." },
    sf:   { name: "Source follower", f: "A<sub>v</sub> = (R<sub>S</sub> ‖ r<sub>o</sub>) / (R<sub>S</sub> ‖ r<sub>o</sub> + 1/g<sub>m</sub>),  R<sub>in</sub> = ∞,  R<sub>out</sub> = (1/g<sub>m</sub>) ‖ r<sub>o</sub> ‖ R<sub>S</sub>",
      calc: function (m, s) { var rl = par(s.rs, m.ro); return { av: rl / (rl + 1 / m.gm), rin: Infinity, rout: par(1 / m.gm, rl) }; },
      note: "A gain a little below 1 but a low output resistance: a buffer that lets a high-impedance stage drive a low-impedance load. Body effect (not modelled here) lowers the gain further." },
    cas:  { name: "Cascode, ideal current-source load", f: "R<sub>out</sub> = r<sub>o1</sub> + r<sub>o2</sub> + g<sub>m2</sub>r<sub>o1</sub>r<sub>o2</sub> ≈ g<sub>m</sub>r<sub>o</sub><sup>2</sup>,  A<sub>v</sub> = −g<sub>m1</sub>R<sub>out</sub>",
      calc: function (m) { var ro = m.ro, rout = 2 * ro + m.gm * ro * ro; return { av: -m.gm * rout, rin: Infinity, rout: rout }; },
      note: "The cascode device shields the input transistor's drain, so R<sub>out</sub> rises by about g<sub>m</sub>r<sub>o</sub> and the gain becomes (g<sub>m</sub>r<sub>o</sub>)<sup>2</sup>. The lab measures R<sub>out</sub> = 27.6 MΩ for two devices with r<sub>o</sub> ≈ 250 kΩ." }
  };

  function init(root) {
    var s = { st: "cs", id: 100e-6, vov: 0.2, lam: 0.1, rd: 5e3, rs: 1e3 };
    var out = el("div");
    var ctl = el("div", { class: "controls" });

    function render() {
      var gm = 2 * s.id / s.vov, ro = s.lam > 0 ? 1 / (s.lam * s.id) : Infinity;
      var st = STAGES[s.st], r = st.calc({ gm: gm, ro: ro }, s);
      var adb = 20 * Math.log10(Math.abs(r.av));
      out.innerHTML = "<div class='readout'><span>g<sub>m</sub> = 2I<sub>D</sub>/V<sub>ov</sub> = <b>" + P.si(gm, "S") + "</b></span><span>r<sub>o</sub> = 1/(λI<sub>D</sub>) = <b>" + (isFinite(ro) ? P.si(ro, "Ω") : "∞") + "</b></span><span>intrinsic gain g<sub>m</sub>r<sub>o</sub> = <b>" + (isFinite(ro) ? (gm * ro).toFixed(1) : "∞") + "</b></span></div>" +
        "<div class='readout'><span>A<sub>v</sub> = <b>" + (isFinite(r.av) ? r.av.toFixed(r.av > -10 && r.av < 10 ? 3 : 1) : "∞") + "</b> (" + (isFinite(adb) ? adb.toFixed(1) : "∞") + " dB)</span><span>R<sub>in</sub> = <b>" + (isFinite(r.rin) ? P.si(r.rin, "Ω") : "∞ (gate)") + "</b></span><span>R<sub>out</sub> = <b>" + (isFinite(r.rout) ? P.si(r.rout, "Ω") : "∞") + "</b></span></div>" +
        "<p class='simnote'><b>" + st.f + "</b></p><p class='simnote'>" + st.note + "</p>";
    }
    function rebuild() {
      ctl.innerHTML = "";
      ctl.appendChild(P.logSlider("ID", 10e-6, 1e-3, s.id, function (v) { return P.si(v, "A"); }, function (v) { s.id = v; render(); }));
      ctl.appendChild(UI.slider("Vov = VGS − VTH", 0.05, 0.5, 0.01, s.vov, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vov = v; render(); }));
      ctl.appendChild(UI.slider("λ", 0, 0.3, 0.01, s.lam, function (v) { return v.toFixed(2) + " V⁻¹"; }, function (v) { s.lam = v; render(); }));
      if (s.st === "cs" || s.st === "csd" || s.st === "cg")
        ctl.appendChild(P.logSlider("RD", 500, 100e3, s.rd, function (v) { return P.si(v, "Ω"); }, function (v) { s.rd = v; render(); }));
      if (s.st === "csd" || s.st === "sf")
        ctl.appendChild(P.logSlider("RS", 100, 100e3, s.rs, function (v) { return P.si(v, "Ω"); }, function (v) { s.rs = v; render(); }));
    }
    var seg = UI.seg(Object.keys(STAGES).map(function (k) { return [k, STAGES[k].name.replace("RS", "Rs")]; }), s.st, function (v) { s.st = v; rebuild(); render(); });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(ctl);
    root.appendChild(out);
    rebuild();
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="stages"]').forEach(init);
  });
})();
