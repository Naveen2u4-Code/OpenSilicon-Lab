/* A08 · Frequency response of a common-source stage.
   Small-signal model: source resistance RS, CGS, CGD (between input and output), CL at the
   output, gm, RD. Exact transfer function (two poles, one right-half-plane zero):
     H(s) = -gm RD (1 - s CGD/gm) / (a s^2 + b s + 1)
     a = RS RD (CGS CGD + CGS CL + CGD CL),  b = RS [CGS + (1 + gm RD) CGD] + RD (CGD + CL)
   compared with the Miller estimate: one pole per node, CGD multiplied by (1 + gm RD). */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { gm: 1e-3, rd: 10e3, rs: 50e3, cgs: 100e-15, cgd: 20e-15, cl: 50e-15 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");

    function render() {
      var A = s.gm * s.rd;
      var a = s.rs * s.rd * (s.cgs * s.cgd + s.cgs * s.cl + s.cgd * s.cl);
      var b = s.rs * (s.cgs + (1 + A) * s.cgd) + s.rd * (s.cgd + s.cl);
      var disc = b * b - 4 * a, real = disc >= 0;
      var p1 = real ? (b - Math.sqrt(disc)) / (2 * a) : null, p2 = real ? (b + Math.sqrt(disc)) / (2 * a) : null;
      var win = 1 / (s.rs * (s.cgs + (1 + A) * s.cgd)), wout = 1 / (s.rd * (s.cl + s.cgd * (1 + 1 / A)));
      var wz = s.gm / s.cgd, wdom = 1 / b;
      var H = function (f) { var w = 2 * Math.PI * f, re = 1 - a * w * w, im = b * w; return A * Math.sqrt(1 + (w / wz) * (w / wz)) / Math.sqrt(re * re + im * im); };
      var M = function (f) { var w = 2 * Math.PI * f; return A / Math.sqrt((1 + (w / win) * (w / win)) * (1 + (w / wout) * (w / wout))); };
      var fs = P.logspace(1e5, 1e11, 400);
      var g = P.setup(cv), c = g.c, L = 64, w = g.W - L - 16;
      var top = Math.ceil(20 * Math.log10(A) / 10) * 10 + 10;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 250 }, { xr: [1e5, 1e11], yr: [top - 80, top], xlog: true, xlabel: "frequency (Hz)", ylabel: "|Av| (dB)" });
      P.trace(c, f, fs, fs.map(function (x) { return 20 * Math.log10(M(x)); }), P.css("--ink-3"), 1.8, [5, 4]);
      P.trace(c, f, fs, fs.map(function (x) { return 20 * Math.log10(H(x)); }), P.css("--analog"), 2.6);
      // exact -3 dB frequency by bisection
      var lo = 1e3, hi = 1e12;
      for (var n = 0; n < 100; n++) { var m = Math.sqrt(lo * hi); if (H(m) > A / Math.SQRT2) lo = m; else hi = m; }
      var f3 = Math.sqrt(lo * hi);
      P.vline(c, f, f3, P.css("--ok"));
      P.label(c, L + 8, 26, "exact", P.css("--analog")); P.label(c, L + 60, 26, "Miller estimate (dashed)", P.css("--ink-3"));
      var tp = 2 * Math.PI;
      out.innerHTML = "<div class='readout'><span>A<sub>0</sub> = g<sub>m</sub>R<sub>D</sub> = <b>" + A.toFixed(1) + "</b></span><span>exact f<sub>−3dB</sub> = <b>" + P.si(f3, "Hz") + "</b></span><span>dominant-pole estimate 1/(2πb) = <b>" + P.si(wdom / tp, "Hz") + "</b></span></div>" +
        "<div class='readout'><span>Miller: f<sub>in</sub> = <b>" + P.si(win / tp, "Hz") + "</b>, f<sub>out</sub> = <b>" + P.si(wout / tp, "Hz") + "</b></span><span>exact poles: " + (real ? "<b>" + P.si(p1 / tp, "Hz") + "</b> and <b>" + P.si(p2 / tp, "Hz") + "</b>" : "complex pair") + "</span><span>RHP zero g<sub>m</sub>/C<sub>GD</sub>: <b>" + P.si(wz / tp, "Hz") + "</b></span></div>" +
        "<p class='simnote'>The Miller estimate gets the input pole right when it dominates (large R<sub>S</sub>) but places the output pole badly, because it ignores that C<sub>GD</sub> couples the two nodes. The dominant-pole estimate 1/b is the sum of all the time constants: in the lab it predicts 9.53 MHz against the exact 9.67 MHz, and the Miller input pole alone 9.95 MHz.</p>";
    }
    var fmtF = function (v) { return P.si(v, "F"); }, fmtR = function (v) { return P.si(v, "Ω"); };
    var ctl = el("div", { class: "controls" }, [
      P.logSlider("gm", 0.1e-3, 10e-3, s.gm, function (v) { return P.si(v, "S"); }, function (v) { s.gm = v; render(); }),
      P.logSlider("RD", 1e3, 100e3, s.rd, fmtR, function (v) { s.rd = v; render(); }),
      P.logSlider("RS (source)", 100, 1e6, s.rs, fmtR, function (v) { s.rs = v; render(); }),
      P.logSlider("CGS", 10e-15, 1e-12, s.cgs, fmtF, function (v) { s.cgs = v; render(); }),
      P.logSlider("CGD", 1e-15, 200e-15, s.cgd, fmtF, function (v) { s.cgd = v; render(); }),
      P.logSlider("CL", 5e-15, 2e-12, s.cl, fmtF, function (v) { s.cl = v; render(); })
    ]);
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="csfreq"]').forEach(init);
  });
})();
