/* Product page · two test-quality simulations.
   data-sim="defectlevel": Williams-Brown, DL = 1 - Y^(1 - T): defective parts that pass a test
     with fault coverage T, for a process yield Y. Plotted as DPPM against coverage.
   data-sim="cpk": a normally distributed parameter against its spec limits.
     Cp = (USL - LSL) / 6 sigma,  Cpk = min(USL - mu, mu - LSL) / 3 sigma, and the parts out of spec. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function phi(x) {                         // standard normal CDF (erf, Abramowitz-Stegun 7.1.26)
    var z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    var e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return x >= 0 ? 0.5 * (1 + e) : 0.5 * (1 - e);
  }
  function tail(x) {                        // 1 - phi(x), accurate far out in the tail
    if (x < 5) return 1 - phi(x);
    return Math.exp(-x * x / 2) / (x * Math.sqrt(2 * Math.PI)) * (1 - 1 / (x * x));
  }

  function initDL(root) {
    var s = { y: 0.8, t: 95 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:280px" }), out = el("div"), ctl = el("div", { class: "controls" });
    var dl = function (y, t) { return 1e6 * (1 - Math.pow(y, 1 - t / 100)); };
    function render() {
      var g = P.setup(cv), c = g.c, L = 70, w = g.W - L - 16, xs = P.linspace(80, 99.99, 400);
      var f = P.frame(c, { x: L, y: 12, w: w, h: 230 }, { xr: [80, 100], yr: [0, 6], xlabel: "fault coverage T (%)", ylabel: "escapes (DPPM)",
        yfmt: function (v) { return P.si(Math.pow(10, v), "", 1).replace(" ", ""); }, yticks: [0, 1, 2, 3, 4, 5, 6] });
      [0.5, 0.8, 0.95].forEach(function (y, i) {
        P.trace(c, f, xs, xs.map(function (t) { return Math.log10(dl(y, t)); }), P.css(["--warn", "--analog", "--ok"][i]), y === s.y ? 2.6 : 1.4);
        P.label(c, L + 8 + i * 90, 28, "Y = " + (100 * y) + " %", P.css(["--warn", "--analog", "--ok"][i]));
      });
      P.trace(c, f, xs, xs.map(function (t) { return Math.log10(dl(s.y, t)); }), P.css("--ink"), 1.4, [4, 3]);
      var v = dl(s.y, s.t);
      P.dot(c, f, s.t, Math.log10(v), P.css("--ink"), 5);
      P.hline(c, f, 2, P.css("--ink-3"));
      out.innerHTML = "<div class='readout'><span>yield Y = <b>" + (100 * s.y).toFixed(0) + " %</b></span><span>coverage T = <b>" + s.t.toFixed(2) + " %</b></span>" +
        "<span>defect level = <b>" + Math.round(v).toLocaleString() + " DPPM</b> (" + (v / 1e4).toFixed(3) + " % of shipped parts)</span>" +
        "<span>coverage for 100 DPPM = <b>" + (100 * (1 - Math.log(1 - 1e-4) / Math.log(s.y))).toFixed(3) + " %</b></span></div>" +
        "<p class='simnote'>The grey line is 100 DPPM, a common target for consumer parts; automotive asks for single-digit DPPM. Lower yield needs higher coverage for the same escape rate, because more of the parts reaching the tester are bad.</p>";
    }
    ctl.appendChild(UI.slider("process yield Y (%)", 30, 99, 1, 80, function (v) { return v.toFixed(0); }, function (v) { s.y = v / 100; render(); }));
    ctl.appendChild(UI.slider("fault coverage T (%)", 80, 99.99, 0.01, s.t, function (v) { return v.toFixed(2); }, function (v) { s.t = v; render(); }));
    root.appendChild(cv); root.appendChild(ctl); root.appendChild(out);
    render(); window.addEventListener("resize", render);
  }

  function initCpk(root) {
    var s = { mu: 1.203, sig: 3, tol: 12 };       // bandgap: 1.200 V +- tol mV, sigma in mV
    var cv = el("canvas", { class: "plotcanvas", style: "height:260px" }), out = el("div"), ctl = el("div", { class: "controls" });
    function render() {
      var sg = s.sig / 1000, lsl = 1.2 - s.tol / 1000, usl = 1.2 + s.tol / 1000;
      var xr = [1.2 - 0.03, 1.2 + 0.03], xs = P.linspace(xr[0], xr[1], 500);
      var pdf = function (x) { return Math.exp(-Math.pow((x - s.mu) / sg, 2) / 2); };
      var g = P.setup(cv), c = g.c, L = 50, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 210 }, { xr: xr, yr: [0, 1.15], xlabel: "bandgap output (V)", ylabel: "",
        xfmt: function (v) { return v.toFixed(3); }, yfmt: function () { return ""; } });
      c.save(); c.fillStyle = P.css("--warn"); c.globalAlpha = 0.35;
      xs.forEach(function (x, i) { if ((x < lsl || x > usl) && i) { c.fillRect(f.X(xs[i - 1]), f.Y(pdf(x)), f.X(x) - f.X(xs[i - 1]) + 0.5, f.Y(0) - f.Y(pdf(x))); } });
      c.restore();
      P.trace(c, f, xs, xs.map(pdf), P.css("--analog"), 2.4);
      P.vline(c, f, lsl, P.css("--warn"), []); P.vline(c, f, usl, P.css("--warn"), []); P.vline(c, f, 1.2, P.css("--ink-3"));
      P.label(c, f.X(lsl) + 4, 28, "LSL", P.css("--warn")); P.label(c, f.X(usl) - 30, 28, "USL", P.css("--warn"));
      var cp = (usl - lsl) / (6 * sg), cpk = Math.min(usl - s.mu, s.mu - lsl) / (3 * sg);
      var ppm = 1e6 * (tail((s.mu - lsl) / sg) + tail((usl - s.mu) / sg));
      out.innerHTML = "<div class='readout'><span>C<sub>p</sub> = <b>" + cp.toFixed(2) + "</b></span><span>C<sub>pk</sub> = <b>" + cpk.toFixed(2) + "</b></span>" +
        "<span>out of spec = <b>" + (ppm >= 10 ? Math.round(ppm).toLocaleString() : ppm.toPrecision(2)) + " ppm</b></span>" +
        "<span>nearest limit at <b>" + (3 * cpk).toFixed(2) + " σ</b></span></div>" +
        "<p class='simnote'>" + (cpk < 0.995 ? "C<sub>pk</sub> below 1: a visible fraction of parts fail. Centre the mean (a trim, or a design fix) before chasing σ."
          : cpk < 1.325 ? "C<sub>pk</sub> from 1 to 1.33: the nearest limit is 3σ away, about 1350 ppm out on that side. Workable, but most customers ask for at least 1.33 (4σ to the nearest limit)."
            : cpk < 1.665 ? "C<sub>pk</sub> ≥ 1.33: the usual minimum for a released product."
              : "C<sub>pk</sub> ≥ 1.67: what automotive customers typically require for critical parameters.") + " C<sub>p</sub> only sees the spread; C<sub>pk</sub> also sees how far the mean has drifted.</p>";
    }
    ctl.appendChild(UI.slider("mean (V)", 1.185, 1.215, 0.0005, s.mu, function (v) { return v.toFixed(4); }, function (v) { s.mu = v; render(); }));
    ctl.appendChild(UI.slider("σ (mV)", 0.5, 8, 0.1, s.sig, function (v) { return v.toFixed(1); }, function (v) { s.sig = v; render(); }));
    ctl.appendChild(UI.slider("spec ± (mV)", 3, 25, 0.5, s.tol, function (v) { return v.toFixed(1); }, function (v) { s.tol = v; render(); }));
    root.appendChild(cv); root.appendChild(ctl); root.appendChild(out);
    render(); window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="defectlevel"]').forEach(initDL);
    document.querySelectorAll('[data-sim="cpk"]').forEach(initCpk);
  });
})();
