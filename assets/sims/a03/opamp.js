/* A03 · Op-amp non-idealities. Three views of one real op-amp:
   finite gain   -> closed-loop gain error for inverting and non-inverting amplifiers
   finite GBW    -> closed-loop bandwidth = GBW / noise gain (one-pole op-amp)
   slew rate     -> a large sine is distorted when its slope ωVp exceeds SR */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { view: "gain", a0: 1e4, r1: 9e3, r2: 1e3, gbw: 1e6, sr: 1e6, vp: 1, f: 100e3 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:280px" });
    var ctl = el("div", { class: "controls" });
    var out = el("div");

    function render() {
      var g = P.setup(cv), c = g.c, L = 64, w = g.W - L - 16, h = 230;
      var ng = 1 + s.r1 / s.r2;                                   // noise gain = 1/K
      if (s.view === "gain") {
        var a0s = P.logspace(10, 1e7, 300);
        var f = P.frame(c, { x: L, y: 10, w: w, h: h }, { xr: [10, 1e7], yr: [0, 100], xlog: true, xlabel: "open-loop gain A0", ylabel: "gain error %", yticks: [0, 20, 40, 60, 80, 100] });
        P.trace(c, f, a0s, a0s.map(function (a) { return 100 * (1 - 1 / (1 + ng / a)); }), P.css("--analog"), 2.4);
        P.vline(c, f, s.a0, P.css("--ok"));
        var gn = ng / (1 + ng / s.a0), gi = -(s.r1 / s.r2) / (1 + ng / s.a0);
        out.innerHTML = "<div class='readout'><span>non-inverting: ideal <b>" + ng.toFixed(2) + "</b>, real <b>" + gn.toFixed(4) + "</b></span><span>inverting: ideal <b>" + (-s.r1 / s.r2).toFixed(2) + "</b>, real <b>" + gi.toFixed(4) + "</b></span><span>error ≈ (1 + R1/R2)/A0 = <b>" + (100 * ng / s.a0).toPrecision(3) + " %</b></span></div>" +
          "<p class='simnote'>Both configurations have the same loop and the same relative error, set by the <b>noise gain</b> 1 + R1/R2 divided by A0. A 0.1 % accurate gain of 10 needs A0 ≥ 10<sup>4</sup> (80 dB).</p>";
      } else if (s.view === "bw") {
        var fs = P.logspace(1, 1e8, 400), fp = s.gbw / s.a0;
        var f2 = P.frame(c, { x: L, y: 10, w: w, h: h }, { xr: [1, 1e8], yr: [-20, 100], xlog: true, xlabel: "frequency (Hz)", ylabel: "gain (dB)", yticks: [-20, 0, 20, 40, 60, 80, 100] });
        var ol = fs.map(function (x) { return 20 * Math.log10(s.a0 / Math.sqrt(1 + (x / fp) * (x / fp))); });
        var cl = fs.map(function (x) { var a = s.a0 / Math.sqrt(1 + (x / fp) * (x / fp)), ph = Math.atan(x / fp);
          var re = 1 + (a * Math.cos(ph)) / ng, im = -(a * Math.sin(ph)) / ng; return 20 * Math.log10(a / Math.sqrt(re * re + im * im)); });
        P.trace(c, f2, fs, ol, P.css("--ink-3"), 1.8);
        P.trace(c, f2, fs, cl, P.css("--analog"), 2.6);
        var fc = s.gbw / ng;
        P.vline(c, f2, fc, P.css("--ok"));
        P.label(c, L + 8, 26, "open loop A(f)", P.css("--ink-3")); P.label(c, L + 140, 26, "closed loop", P.css("--analog"));
        out.innerHTML = "<div class='readout'><span>op-amp pole f<sub>p</sub> = GBW/A0 = <b>" + P.si(fp, "Hz") + "</b></span><span>closed-loop gain <b>" + ng.toFixed(2) + "</b></span><span>bandwidth ≈ GBW/(1 + R1/R2) = <b>" + P.si(fc, "Hz") + "</b></span></div>" +
          "<p class='simnote'>Feedback trades gain for bandwidth: the closed-loop curve follows the open-loop one down once it meets it. Gain × bandwidth stays equal to GBW. The lab measures 100.1 kHz for a gain of 10 with GBW = 1 MHz.</p>";
      } else {
        var T = 1 / s.f, N = 1200, dt = 3 * T / N, y = 0, ts = [], xi = [], yo = [], lim = false;
        for (var n = 0; n <= N; n++) {
          var t = n * dt, x = s.vp * Math.sin(2 * Math.PI * s.f * t), d = x - y, step = s.sr * dt;
          if (Math.abs(d) > step) { y += d > 0 ? step : -step; if (t > T) lim = true; } else y = x;
          ts.push(t); xi.push(x); yo.push(y);
        }
        var f3 = P.frame(c, { x: L, y: 10, w: w, h: h }, { xr: [0, 3 * T], yr: [-1.2 * s.vp, 1.2 * s.vp], xlabel: "time (s)", ylabel: "voltage (V)" });
        P.trace(c, f3, ts, xi, P.css("--ink-3"), 1.6, [5, 4]);
        P.trace(c, f3, ts, yo, P.css("--analog"), 2.4);
        var fpb = s.sr / (2 * Math.PI * s.vp);
        out.innerHTML = "<div class='readout'><span>max slope of the ideal output ωV<sub>p</sub> = <b>" + P.si(2 * Math.PI * s.f * s.vp, "V/s") + "</b></span><span>SR = <b>" + P.si(s.sr, "V/s") + "</b></span><span>full-power bandwidth SR/(2πV<sub>p</sub>) = <b>" + P.si(fpb, "Hz") + "</b></span></div>" +
          (lim ? "<div class='verdict bad'><b>Slewing.</b> The output moves at its maximum rate and turns into a triangle: large-signal distortion that no amount of small-signal bandwidth fixes.</div>" : "<div class='verdict ok'>No slewing: the output follows (unity-gain buffer, small-signal bandwidth assumed large).</div>");
      }
    }
    function rebuild() {
      ctl.innerHTML = "";
      var add = function (x) { ctl.appendChild(x); };
      if (s.view !== "slew") {
        add(P.logSlider("A0", 10, 1e7, s.a0, function (v) { return P.si(v, "") + " (" + (20 * Math.log10(v)).toFixed(0) + " dB)"; }, function (v) { s.a0 = v; render(); }));
        add(P.logSlider("R1/R2", 0.01, 1000, s.r1 / s.r2, function (v) { return v.toPrecision(3); }, function (v) { s.r1 = v * s.r2; render(); }));
      }
      if (s.view === "bw") add(P.logSlider("GBW", 1e4, 1e8, s.gbw, function (v) { return P.si(v, "Hz"); }, function (v) { s.gbw = v; render(); }));
      if (s.view === "slew") {
        add(P.logSlider("SR", 1e5, 1e8, s.sr, function (v) { return P.si(v * 1e-6, "V/µs"); }, function (v) { s.sr = v; render(); }));
        add(UI.slider("Vp", 0.1, 5, 0.1, s.vp, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vp = v; render(); }));
        add(P.logSlider("f", 1e3, 10e6, s.f, function (v) { return P.si(v, "Hz"); }, function (v) { s.f = v; render(); }));
      }
    }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["gain", "Finite gain"], ["bw", "Finite bandwidth"], ["slew", "Slew rate"]], s.view, function (v) { s.view = v; rebuild(); render(); })]));
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    rebuild();
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="opamp"]').forEach(init);
  });
})();
