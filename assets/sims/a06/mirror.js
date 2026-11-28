/* A06 · Current mirrors: IOUT versus VOUT. Square-law NMOS with channel-length modulation.
   Simple mirror: M1 (diode) sets VGS from IREF; M2 copies it.
   Cascode mirror: M3/M4 bottom pair, M5/M6 on top; the cascode gate sits at about 2 VGS.
   For each VOUT the stack M4-M6 is solved exactly (bisection on the internal node VX),
   including triode operation, so the knee (compliance voltage) is real, not drawn. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, VTH = 0.5;

  function ids(k, vgs, vds, lam) {
    var vov = vgs - VTH;
    if (vov <= 0) return 0;
    if (vds < vov) return k * (vov * vds - vds * vds / 2) * (1 + lam * vds);
    return 0.5 * k * vov * vov * (1 + lam * vds);
  }
  function vgsFor(k, i, lam) {          // diode-connected device: VDS = VGS
    var lo = VTH, hi = 3;
    for (var n = 0; n < 80; n++) { var m = 0.5 * (lo + hi); if (ids(k, m, m, lam) < i) lo = m; else hi = m; }
    return 0.5 * (lo + hi);
  }

  function init(root) {
    var s = { iref: 50e-6, ratio: 2, k: 2e-3, lam: 0.1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");

    function render() {
      var k2 = s.k * s.ratio, vgs = vgsFor(s.k, s.iref, s.lam), vov = vgs - VTH;
      var vc = vgs + vgsFor(s.k, s.iref, s.lam);          // top diode of the bias stack, approximately VGS above VX
      var vs = P.linspace(0, 1.8, 361);
      var simple = vs.map(function (v) { return ids(k2, vgs, v, s.lam); });
      var cas = vs.map(function (v) {
        var lo = 0, hi = v;
        for (var n = 0; n < 60; n++) {
          var x = 0.5 * (lo + hi), ib = ids(k2, vgs, x, s.lam), it = ids(k2, vc - x, v - x, s.lam);
          if (it > ib) lo = x; else hi = x;
        }
        return ids(k2, vgs, 0.5 * (lo + hi), s.lam);
      });
      var g = P.setup(cv), c = g.c, L = 70, w = g.W - L - 16;
      var top = s.ratio * s.iref * 1.35;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 250 }, { xr: [0, 1.8], yr: [0, top], xlabel: "VOUT (V)", ylabel: "IOUT (A)" });
      P.hline(c, f, s.ratio * s.iref, P.css("--ink-3"));
      P.trace(c, f, vs, simple, P.css("--digital"), 2.2);
      P.trace(c, f, vs, cas, P.css("--analog"), 2.6);
      P.vline(c, f, vov, P.css("--digital")); P.vline(c, f, vgs + vov, P.css("--analog"));
      P.label(c, L + 8, 26, "simple", P.css("--digital")); P.label(c, L + 70, 26, "cascode", P.css("--analog")); P.label(c, L + 140, 26, "grey: ideal N·IREF", P.css("--ink-3"));
      var gm = 2 * s.ratio * s.iref / vov, ro = 1 / (s.lam * s.ratio * s.iref);
      var err = ids(k2, vgs, 1.2, s.lam) / (s.ratio * s.iref) - 1;
      out.innerHTML = "<div class='readout'><span>V<sub>GS</sub> = <b>" + vgs.toFixed(3) + " V</b>, V<sub>ov</sub> = <b>" + vov.toFixed(3) + " V</b></span><span>simple: R<sub>out</sub> ≈ r<sub>o</sub> = <b>" + P.si(ro, "Ω") + "</b>, error at 1.2 V <b>" + (100 * err).toFixed(1) + " %</b></span><span>cascode: R<sub>out</sub> ≈ g<sub>m</sub>r<sub>o</sub><sup>2</sup> = <b>" + P.si(gm * ro * ro, "Ω") + "</b></span></div>" +
        "<div class='readout'><span>minimum V<sub>OUT</sub>: simple <b>V<sub>ov</sub> = " + vov.toFixed(2) + " V</b> (blue line)</span><span>cascode <b>V<sub>GS</sub> + V<sub>ov</sub> = " + (vgs + vov).toFixed(2) + " V</b> (orange line)</span></div>" +
        "<p class='simnote'>The simple mirror copies I<sub>REF</sub> exactly only when V<sub>OUT</sub> = V<sub>GS</sub>; elsewhere channel-length modulation adds λΔV<sub>DS</sub> of error. The cascode holds the copy flat, but needs a threshold voltage more headroom: a wide-swing cascode biases the top gate lower to win back V<sub>TH</sub>.</p>";
    }
    var ctl = el("div", { class: "controls" }, [
      P.logSlider("IREF", 5e-6, 500e-6, s.iref, function (v) { return P.si(v, "A"); }, function (v) { s.iref = v; render(); }),
      UI.slider("ratio (W/L)2 / (W/L)1", 1, 8, 1, s.ratio, function (v) { return v + " : 1"; }, function (v) { s.ratio = v; render(); }),
      P.logSlider("K = μnCox W/L", 0.2e-3, 20e-3, s.k, function (v) { return P.si(v, "A/V²"); }, function (v) { s.k = v; render(); }),
      UI.slider("λ", 0, 0.3, 0.01, s.lam, function (v) { return v.toFixed(2) + " V⁻¹"; }, function (v) { s.lam = v; render(); })
    ]);
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="mirror"]').forEach(init);
  });
})();
