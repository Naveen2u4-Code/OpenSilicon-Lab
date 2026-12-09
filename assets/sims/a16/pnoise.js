/* A16: PLL output phase noise. The reference (with PFD and charge pump) is multiplied by N and low-pass filtered
   by the loop; the VCO's own noise is high-pass filtered. Second-order type-II loop. RMS jitter from 10 kHz to 100 MHz. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, FREF = 25e6;

  function init(root) {
    var s = { fn: 800e3, z: 0.707, vco: -110, ref: -150, n: 96 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:320px", role: "img", "aria-label": "Phase noise against offset frequency: reference times N, VCO, and the PLL output" }), out = el("div");

    function H(f) { // closed loop (2 z wn s + wn^2) / (s^2 + 2 z wn s + wn^2), magnitudes of H and 1 - H
      var wn = 2 * Math.PI * s.fn, w = 2 * Math.PI * f;
      var nr = wn * wn, ni = 2 * s.z * wn * w, dr = wn * wn - w * w, di = 2 * s.z * wn * w, d2 = dr * dr + di * di;
      return [(nr * nr + ni * ni) / d2, (w * w * w * w) / d2];
    }
    function vcoN(f) { // 1/f^2 from the 1 MHz value, 1/f^3 below a 100 kHz flicker corner, floor -165 dBc/Hz
      var l = s.vco - 20 * Math.log10(f / 1e6) + (f < 1e5 ? 10 * Math.log10(1e5 / f) : 0);
      return 10 * Math.log10(Math.pow(10, l / 10) + Math.pow(10, -16.5));
    }
    function refN(f) { return s.ref + 20 * Math.log10(s.n) + (f < 3e3 ? 10 * Math.log10(3e3 / f) : 0); }

    function render() {
      var fs = P.logspace(1e3, 1e8, 300), a = [], b = [], o = [], i;
      fs.forEach(function (f) {
        var h = H(f), r = refN(f), v = vcoN(f);
        a.push(r + 10 * Math.log10(h[0])); b.push(v + 10 * Math.log10(h[1]));
        o.push(10 * Math.log10(Math.pow(10, a[a.length - 1] / 10) + Math.pow(10, b[b.length - 1] / 10)));
      });
      var integ = 0, lo = 1e4;
      for (i = 1; i < fs.length; i++) if (fs[i] > lo) integ += 0.5 * (Math.pow(10, o[i] / 10) + Math.pow(10, o[i - 1] / 10)) * (fs[i] - fs[i - 1]);
      var f0 = s.n * FREF, rad = Math.sqrt(2 * integ), jit = rad / (2 * Math.PI * f0);
      // crossing of the unfiltered curves: the bandwidth that balances the two
      var fx = null; for (i = 1; i < fs.length; i++) if ((refN(fs[i - 1]) - vcoN(fs[i - 1])) * (refN(fs[i]) - vcoN(fs[i])) <= 0) fx = fs[i];
      var g = P.setup(cv), c = g.c, L = 58, f = P.frame(c, { x: L, y: 10, w: g.W - L - 16, h: g.H - 52 }, { xr: [1e3, 1e8], yr: [-170, -50], xlog: true, xlabel: "offset from the carrier (Hz)", ylabel: "dBc/Hz", yticks: [-160, -140, -120, -100, -80, -60] });
      P.trace(c, f, fs, fs.map(refN), P.css("--digital"), 1, [5, 4]);
      P.trace(c, f, fs, fs.map(vcoN), P.css("--analog"), 1, [5, 4]);
      P.trace(c, f, fs, o, P.css("--ink"), 2.5);
      P.vline(c, f, s.fn, P.css("--ok"));
      P.label(c, f.r.x + 6, f.Y(refN(1e3)) - 6, "reference × N", P.css("--digital"));
      P.label(c, f.X(1.5e4), f.Y(vcoN(1.5e4)) + 16, "free VCO", P.css("--analog"));
      P.label(c, f.X(s.fn) + 4, f.r.y + 14, "loop", P.css("--ok"));
      var msg;
      if (fx && s.fn < fx / 3) msg = "The loop is too slow: between the loop bandwidth and about " + P.si(fx, "Hz") + " the output follows the noisy free-running VCO. Widen the loop.";
      else if (fx && s.fn > fx * 3) msg = "The loop is too fast: up to its bandwidth it copies the reference noise, multiplied by N², which is now above the VCO's. Narrow the loop, or use a smaller N.";
      else msg = "Near the best bandwidth: the loop hands over from reference to VCO where their noise is about equal. Low damping would add a peak at the hand-over.";
      out.innerHTML = "<div class='readout'><span>output <b>" + (f0 / 1e9).toFixed(2) + " GHz</b></span><span>rms jitter <b>" + (jit * 1e15).toFixed(0) + " fs</b></span><span>integrated <b>" + (rad * 180 / Math.PI).toFixed(2) + "°</b></span>" + (fx ? "<span>curves cross at <b>" + P.si(fx, "Hz") + "</b></span>" : "") + "</div><p class='simnote'>" + msg + "</p>";
    }
    root.appendChild(el("div", { class: "chips" }, [UI.seg([[0.4, "ζ = 0.4"], [0.707, "ζ = 0.7"], [1.5, "ζ = 1.5"]], 0.707, function (v) { s.z = v; render(); })]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      P.logSlider("loop bandwidth", 10e3, 5e6, s.fn, function (v) { return P.si(v, "Hz"); }, function (v) { s.fn = v; render(); }),
      UI.slider("VCO at 1 MHz", -130, -85, 1, s.vco, function (v) { return v + " dBc/Hz"; }, function (v) { s.vco = v; render(); }),
      UI.slider("reference floor", -165, -135, 1, s.ref, function (v) { return v + " dBc/Hz"; }, function (v) { s.ref = v; render(); }),
      UI.slider("N", 8, 200, 1, s.n, function (v) { return v + "  (" + (v * FREF / 1e9).toFixed(2) + " GHz)"; }, function (v) { s.n = v; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="pnoise"]').forEach(init); });
})();
