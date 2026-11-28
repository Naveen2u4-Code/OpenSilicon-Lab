/* A07 · Differential pair, large signal.
   MOS pair (square law):  ΔI = (1/2) K ΔV sqrt(4 ISS / K − ΔV²)  for |ΔV| < sqrt(2 ISS / K)
   Bipolar pair:           ΔI = IEE tanh(ΔV / 2VT)
   The output is ΔVout = −RD ΔI; the slope at ΔV = 0 is the small-signal gain. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, VT = 0.026;

  function init(root) {
    var s = { kind: "mos", iss: 200e-6, k: 2e-3, rd: 5e3 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:320px" });
    var out = el("div");
    var ctl = el("div", { class: "controls" });

    function dI(v) {
      if (s.kind === "bjt") return s.iss * Math.tanh(v / (2 * VT));
      var lim = Math.sqrt(2 * s.iss / s.k);
      if (Math.abs(v) >= lim) return v > 0 ? s.iss : -s.iss;
      return 0.5 * s.k * v * Math.sqrt(4 * s.iss / s.k - v * v);
    }
    function render() {
      var gm = s.kind === "bjt" ? s.iss / 2 / VT : Math.sqrt(s.k * s.iss);
      var lim = s.kind === "bjt" ? 4 * VT * 2 : Math.sqrt(2 * s.iss / s.k);
      var xr = s.kind === "bjt" ? 0.3 : Math.max(0.2, 1.6 * lim);
      var xs = P.linspace(-xr, xr, 600), ys = xs.map(dI);
      var g = P.setup(cv), c = g.c, L = 70, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 270 }, { xr: [-xr, xr], yr: [-1.3 * s.iss, 1.3 * s.iss], xlabel: "ΔVin = Vin1 − Vin2 (V)", ylabel: "ΔI = ID1 − ID2 (A)" });
      P.hline(c, f, s.iss, P.css("--ink-3")); P.hline(c, f, -s.iss, P.css("--ink-3"));
      P.trace(c, f, xs, xs.map(function (x) { return gm * x; }), P.css("--ok"), 1.5, [5, 4]);
      P.trace(c, f, xs, ys, P.css("--analog"), 2.6);
      if (s.kind === "mos") { P.vline(c, f, lim, P.css("--digital")); P.vline(c, f, -lim, P.css("--digital")); }
      P.label(c, L + 8, 28, "ΔI", P.css("--analog")); P.label(c, L + 40, 28, "small-signal line gm·ΔV", P.css("--ok"));
      var gain = gm * s.rd;
      out.innerHTML = "<div class='readout'><span>G<sub>m</sub> (slope at 0) = <b>" + P.si(gm, "S") + "</b>" + (s.kind === "bjt" ? " = I<sub>EE</sub>/(2V<sub>T</sub>)" : " = √(K I<sub>SS</sub>)") + "</span><span>|A<sub>v</sub>| = G<sub>m</sub>R<sub>D</sub> = <b>" + gain.toFixed(2) + "</b></span>" +
        (s.kind === "mos" ? "<span>one side off at |ΔV| = √(2I<sub>SS</sub>/K) = <b>" + P.si(lim, "V") + "</b> (blue lines)</span>" : "<span>90 % of I<sub>EE</sub> steered at |ΔV| ≈ <b>" + P.si(2 * VT * 1.472, "V") + "</b></span>") + "</div>" +
        "<p class='simnote'>" + (s.kind === "mos"
          ? "The linear range grows with the overdrive: double I<sub>SS</sub> at fixed K and both G<sub>m</sub> and the range grow by √2. Halve K (narrower devices) and G<sub>m</sub> falls while the range grows. The lab measures G<sub>m</sub>R<sub>D</sub> = 3.162 and a turn-off point of 0.447 V for I<sub>SS</sub> = 200 µA, K = 2 mA/V², R<sub>D</sub> = 5 kΩ."
          : "A bipolar pair steers its whole tail current within about ±4V<sub>T</sub> ≈ ±100 mV, whatever I<sub>EE</sub> is: higher G<sub>m</sub> for the same current than a MOS pair, but a much narrower linear range.") + "</p>";
    }
    function rebuild() {
      ctl.innerHTML = "";
      ctl.appendChild(P.logSlider(s.kind === "bjt" ? "IEE" : "ISS", 10e-6, 2e-3, s.iss, function (v) { return P.si(v, "A"); }, function (v) { s.iss = v; render(); }));
      if (s.kind === "mos") ctl.appendChild(P.logSlider("K = μnCox W/L", 0.2e-3, 20e-3, s.k, function (v) { return P.si(v, "A/V²"); }, function (v) { s.k = v; render(); }));
      ctl.appendChild(P.logSlider("RD", 500, 50e3, s.rd, function (v) { return P.si(v, "Ω"); }, function (v) { s.rd = v; render(); }));
    }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["mos", "MOS pair"], ["bjt", "Bipolar pair"]], s.kind, function (v) { s.kind = v; rebuild(); render(); })]));
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    rebuild();
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="diffpair"]').forEach(init);
  });
})();
