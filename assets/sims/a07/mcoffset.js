/* A07 · Monte Carlo offset of a 5-transistor OTA.
   Each run draws a random VTH for each of the four transistors (Pelgrom: sigma = AVT / sqrt(W L)),
   and refers the mismatch to the input:
     VOS = (VTH1 - VTH2) + (gm3/gm1) (VTH3 - VTH4)
   The histogram is compared with the hand result
     sigma(VOS)^2 = 2 AVT^2 / (W L)_12 + (gm3/gm1)^2 2 AVT^2 / (W L)_34
   The lab (spice/mc_offset.spice) does the same with full ngspice operating points. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function rng(seed) {             // mulberry32, so a run can be repeated
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function erf(x) {                // Abramowitz-Stegun 7.1.26
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }

  function init(root) {
    var s = { a12: 20, a34: 10, ratio: 0.45, avt: 5, n: 300, spec: 3, seed: 42 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");
    var ctl = el("div", { class: "controls" });
    var data = [];

    function sample() {
      var r = rng(s.seed), sn = s.avt / Math.sqrt(s.a12), sp = s.avt / Math.sqrt(s.a34);
      data = [];
      for (var k = 0; k < s.n; k++) {
        var d12 = sn * (gauss(r) - gauss(r)), d34 = sp * (gauss(r) - gauss(r));
        data.push(d12 + s.ratio * d34);
      }
    }
    function render() {
      var sig = Math.sqrt(2 * s.avt * s.avt / s.a12 + s.ratio * s.ratio * 2 * s.avt * s.avt / s.a34);
      var mu = data.reduce(function (a, b) { return a + b; }, 0) / data.length;
      var sd = Math.sqrt(data.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / data.length);
      var pass = data.filter(function (v) { return Math.abs(v) <= s.spec; }).length;
      var xr = Math.max(4 * sig, 1.3 * s.spec), nb = 41, bw = 2 * xr / nb, bins = [];
      for (var i = 0; i < nb; i++) bins.push(0);
      data.forEach(function (v) { var b = Math.floor((v + xr) / bw); if (b >= 0 && b < nb) bins[b]++; });
      var peak = data.length * bw / (sig * Math.sqrt(2 * Math.PI));
      var ymax = 1.15 * Math.max(peak, Math.max.apply(null, bins));

      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 250 }, { xr: [-xr, xr], yr: [0, ymax], xlabel: "input-referred offset VOS (mV)", ylabel: "runs",
        xfmt: function (v) { return v.toFixed(1); }, yfmt: function (v) { return v.toFixed(0); } });
      c.save();
      for (i = 0; i < nb; i++) {
        var x0 = -xr + i * bw, inside = Math.abs(x0 + bw / 2) <= s.spec;
        c.fillStyle = inside ? P.css("--analog") : P.css("--warn");
        c.globalAlpha = 0.55;
        c.fillRect(f.X(x0) + 0.5, f.Y(bins[i]), f.X(x0 + bw) - f.X(x0) - 1, f.Y(0) - f.Y(bins[i]));
      }
      c.restore();
      var xs = P.linspace(-xr, xr, 300);
      P.trace(c, f, xs, xs.map(function (x) { return peak * Math.exp(-x * x / (2 * sig * sig)); }), P.css("--ink"), 1.8, [5, 4]);
      P.vline(c, f, s.spec, P.css("--ok")); P.vline(c, f, -s.spec, P.css("--ok"));
      P.vline(c, f, 3 * sig, P.css("--ink-3"), [2, 3]); P.vline(c, f, -3 * sig, P.css("--ink-3"), [2, 3]);
      P.label(c, L + 8, 28, "hand-predicted Gaussian (dashed)", P.css("--ink"));
      P.label(c, L + 8, 44, "spec ±" + s.spec + " mV (green)   ±3σ (grey)", P.css("--ok"));

      var area = 2 * s.a12 + 2 * s.a34;
      var yHand = erf(s.spec / (sig * Math.SQRT2));
      out.innerHTML = "<div class='readout'>" +
        "<span>σ(V<sub>OS</sub>) hand = <b>" + sig.toFixed(2) + " mV</b></span>" +
        "<span>σ from " + s.n + " runs = <b>" + sd.toFixed(2) + " ± " + (sd / Math.sqrt(2 * s.n)).toFixed(2) + " mV</b></span>" +
        "<span>mean = <b>" + mu.toFixed(2) + " mV</b></span>" +
        "<span>within ±" + s.spec + " mV: <b>" + (100 * pass / s.n).toFixed(1) + " %</b> (hand " + (100 * yHand).toFixed(1) + " %)</span>" +
        "<span>gate area of the four devices = <b>" + area.toFixed(0) + " µm²</b></span>" +
        "<span>input pair share of σ² = <b>" + (100 * (2 * s.avt * s.avt / s.a12) / (sig * sig)).toFixed(0) + " %</b></span></div>" +
        "<p class='simnote'>" + (s.n < 1000
          ? "With " + s.n + " runs the σ estimate itself is uncertain by about 1/√(2N) = " + (100 / Math.sqrt(2 * s.n)).toFixed(1) + " %. Press <b>Run again</b> a few times and watch it move; then try 10 000 runs."
          : "With " + s.n + " runs the histogram follows the Gaussian closely. A yield of 99.7 % needs the spec at 3σ; for millions of parts, designers target 4–6σ.") + "</p>";
    }
    function update() { sample(); render(); }

    ctl.appendChild(P.logSlider("input pair W·L (µm²)", 1, 400, s.a12, function (v) { return v.toFixed(v < 10 ? 1 : 0); }, function (v) { s.a12 = v; update(); }));
    ctl.appendChild(P.logSlider("mirror W·L (µm²)", 1, 400, s.a34, function (v) { return v.toFixed(v < 10 ? 1 : 0); }, function (v) { s.a34 = v; update(); }));
    ctl.appendChild(UI.slider("gm3/gm1", 0.1, 1.5, 0.05, s.ratio, function (v) { return v.toFixed(2); }, function (v) { s.ratio = v; update(); }));
    ctl.appendChild(UI.slider("AVT (mV·µm)", 1, 10, 0.5, s.avt, function (v) { return v.toFixed(1); }, function (v) { s.avt = v; update(); }));
    ctl.appendChild(UI.slider("spec |VOS| ≤ (mV)", 0.5, 10, 0.5, s.spec, function (v) { return v.toFixed(1); }, function (v) { s.spec = v; render(); }));
    var again = el("button", { type: "button", class: "btn small", text: "Run again" });
    again.addEventListener("click", function () { s.seed = (s.seed * 1103515245 + 12345) >>> 0; update(); });
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([["100", "100 runs"], ["300", "300 runs"], ["1000", "1 000"], ["10000", "10 000"]], "300", function (v) { s.n = +v; update(); }),
      again
    ]));
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    update();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="mcoffset"]').forEach(init);
  });
})();
