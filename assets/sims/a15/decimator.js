/* A15: sinc^K (CIC) decimation filter: response, aliasing bands, and the noise that folds into the signal band. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  function init(root) {
    var s = { k: 3, r: 16, left: 4, ord: 2 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px", role: "img", "aria-label": "Gain of the sinc filter against frequency, with the bands that alias into the signal" }), out = el("div");
    function H(f) { var d = Math.sin(Math.PI * f); return Math.abs(d) < 1e-9 ? 1 : Math.pow(Math.abs(Math.sin(Math.PI * f * s.r) / (s.r * d)), s.k); }
    function noise(f) { return Math.pow(2 * Math.sin(Math.PI * f), 2 * s.ord); }
    function render() {
      var fb = 0.5 / s.r / s.left, g = P.setup(cv), c = g.c, xm = Math.min(0.5, 3.5 / s.r), xs = P.linspace(0, xm, 700), i, j;
      var f = P.frame(c, { x: 58, y: 10, w: g.W - 76, h: g.H - 52 }, { xr: [0, xm], yr: [-120, 5], xlabel: "frequency / fs", ylabel: "dB", yticks: [-120, -90, -60, -30, 0], nx: 5, xfmt: function (v) { return String(+v.toPrecision(2)); } });
      var band = function (a, b, col) { a = Math.max(a, 0); b = Math.min(b, xm); if (b <= a) return; c.save(); c.globalAlpha = 0.18; c.fillStyle = col; c.fillRect(f.X(a), f.r.y, Math.max(1.5, f.X(b) - f.X(a)), f.r.h); c.restore(); };
      band(0, fb, P.css("--ok"));
      for (i = 1; i <= s.r / 2; i++) band(i / s.r - fb, i / s.r + fb, P.css("--warn"));
      P.trace(c, f, xs, xs.map(function (x) { return Math.max(-200, 20 * Math.log10(H(x) + 1e-12)); }), P.css("--digital"), 2);
      // noise already in the band, against noise that decimation folds into it
      var n = 400, own = 0, fold = 0;
      for (j = 0; j < n; j++) {
        var x = (j + 0.5) / n * fb; own += noise(x) * H(x) * H(x);
        for (i = 1; i < s.r; i++) { var q = i / s.r + x; fold += noise(q) * Math.pow(H(q), 2); }
      }
      var droop = 20 * Math.log10(H(fb)), att = 20 * Math.log10(H(1 / s.r - fb) + 1e-12), loss = 10 * Math.log10(1 + fold / own), w = 2 + Math.round(s.k * Math.log2(s.r));
      var msg = loss > 1 ? "Too much noise folds in. " + (s.k <= s.ord ? "The filter's order should exceed the modulator's by at least one." : "Keep some oversampling after this filter, or raise its order.") : droop < -3 ? "The noise is under control but the filter droops at the band edge. Decimate less here, or correct the droop in the next filter." : "Good: folded noise is negligible. A sharper filter, after this one, removes the rest of the oversampling" + (s.left > 1 ? " (" + s.left + "×) and corrects the droop." : ".");
      out.innerHTML = "<div class='readout'><span>gain at the band edge <b>" + droop.toFixed(2) + " dB</b></span><span>worst alias <b>" + att.toFixed(1) + " dB</b></span><span>SNR lost to folded noise <b>" + (loss < 0.005 ? "&lt; 0.01" : loss.toFixed(2)) + " dB</b></span><span>register width <b>" + w + " bits</b></span><span>total OSR <b>" + s.r * s.left + "</b></span></div><p class='simnote'>Green: signal band. Amber: frequencies that alias into it. " + msg + "</p>";
    }
    var pw = [4, 8, 16, 32, 64], lf = [1, 2, 4, 8];
    root.appendChild(el("div", { class: "chips" }, [UI.seg([[1, "modulator: 1st order"], [2, "2nd order"]], 2, function (v) { s.ord = v; render(); })]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("filter order K", 1, 5, 1, 3, String, function (v) { s.k = v; render(); }),
      UI.slider("decimate by R", 0, 4, 1, 2, function (v) { return String(pw[v]); }, function (v) { s.r = pw[v]; render(); }),
      UI.slider("oversampling left", 0, 3, 1, 2, function (v) { return lf[v] + "×"; }, function (v) { s.left = lf[v]; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="decimator"]').forEach(init); });
})();
