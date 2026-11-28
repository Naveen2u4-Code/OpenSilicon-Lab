/* A04 · A latch is an amplifier with positive feedback. Two cross-coupled inverters
   biased at VM amplify any difference exponentially:  ΔV(t) = ΔV0 · e^(t/τ),  τ = C/gm.
   The time to resolve grows only with ln(1/ΔV0): small inputs are slow, and an input of
   exactly zero never resolves (metastability, D06). This is the core of every comparator
   (A13) and every flip-flop. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { gm: 1e-3, c: 50e-15, vfin: 0.9, tavail: 1e-9 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");
    var INPUTS = [1e-1, 1e-2, 1e-3, 1e-4, 1e-6];
    function render() {
      var tau = s.c / s.gm, tmax = Math.max(s.tavail * 1.4, tau * Math.log(s.vfin / 1e-6) * 1.1);
      var g = P.setup(cv), c = g.c, L = 64, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 250 }, { xr: [0, tmax], yr: [-6, 0.5], xlabel: "time", ylabel: "|ΔV| (V)", xfmt: function (v) { return P.si(v, "s", 2); }, yfmt: function (v) { return P.si(Math.pow(10, v), "V", 1); } });
      var cols = ["--analog", "--digital", "--ok", "--warn", "--ink-3"];
      var ts = P.linspace(0, tmax, 300);
      INPUTS.forEach(function (v0, k) {
        P.trace(c, f, ts, ts.map(function (t) { return Math.log10(Math.min(s.vfin, v0 * Math.exp(t / tau))); }), P.css(cols[k]), 2);
      });
      P.hline(c, f, Math.log10(s.vfin), P.css("--ink-3"));
      P.vline(c, f, s.tavail, "#d64545");
      var v0min = s.vfin * Math.exp(-s.tavail / tau);
      out.innerHTML = "<div class='readout'><span>τ = C/g<sub>m</sub> = <b>" + P.si(tau, "s") + "</b></span>" +
        INPUTS.map(function (v0) { return "<span>ΔV<sub>0</sub> " + P.si(v0, "V", 1) + ": <b>" + P.si(tau * Math.log(s.vfin / v0), "s") + "</b></span>"; }).join("") + "</div>" +
        "<div class='readout'><span>in the available " + P.si(s.tavail, "s") + " (red line), inputs below <b>" + P.si(v0min, "V") + "</b> do not resolve</span></div>" +
        "<p class='simnote'>Each decade less input adds the same time, τ ln 10 ≈ 2.3τ. Doubling g<sub>m</sub> (or halving C) halves τ, which shrinks the unresolved input range exponentially: this is why comparators spend current on the latch, and why a faster flip-flop technology has a better synchronizer MTBF.</p>";
    }
    var ctl = el("div", { class: "controls" }, [
      P.logSlider("gm", 0.1e-3, 10e-3, s.gm, function (v) { return P.si(v, "S"); }, function (v) { s.gm = v; render(); }),
      P.logSlider("C (each node)", 5e-15, 500e-15, s.c, function (v) { return P.si(v, "F"); }, function (v) { s.c = v; render(); }),
      P.logSlider("time available", 0.1e-9, 10e-9, s.tavail, function (v) { return P.si(v, "s"); }, function (v) { s.tavail = v; render(); })
    ]);
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="latch"]').forEach(init);
  });
})();
