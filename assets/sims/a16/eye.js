/* A16: eye diagram of a 5 Gb/s link. Skin-effect channel exp(-k sqrt(s/w0)) (step response erfc), then an optional
   CTLE (1 + s/wz) / ((1 + s/wp)(1 + s/wo)) with DC gain 1/peaking, noise and random jitter. PRBS7 data. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, UI_S = 200e-12, OS = 16, SPAN = 40, FO = 8e9;

  function erfc(x) { // Numerical Recipes erfcc, relative error below 1.2e-7
    var z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    var r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  function prbs7() { var st = 127, out = [], i; for (i = 0; i < 127; i++) { var b = ((st >> 6) ^ (st >> 5)) & 1; st = ((st << 1) | b) & 127; out.push(b); } return out; }
  var BITS = prbs7();

  function pulse(loss) {
    var k = loss / 20 * Math.log(10) / (Math.sqrt(2.5) * Math.cos(Math.PI / 4)), w0 = 2 * Math.PI * 1e9, dt = UI_S / OS, st = [0], i, p = [];
    for (i = 1; i < SPAN * OS + OS; i++) st.push(loss > 0 ? erfc(k / (2 * Math.sqrt(w0 * i * dt))) : 1);
    for (i = 0; i < SPAN * OS; i++) p.push(st[i] - (i >= OS ? st[i - OS] : 0));
    return p;
  }
  function first(x, tn, td) {
    var T = UI_S / OS, b0 = 1 + 2 * tn / T, b1 = 1 - 2 * tn / T, a0 = 1 + 2 * td / T, a1 = 1 - 2 * td / T, y = [], xp = 0, yp = 0;
    x.forEach(function (v) { yp = (b0 * v + b1 * xp - a1 * yp) / a0; xp = v; y.push(yp); });
    return y;
  }
  function ctle(x, fz, pk) {
    var g = Math.pow(10, pk / 20), tz = 1 / (2 * Math.PI * fz), tp = tz / g, to = 1 / (2 * Math.PI * FO);
    return first(first(x, tz, tp), 0, to).map(function (v) { return v / g; });
  }

  function init(root) {
    var s = { loss: 12, eq: 1, fz: 1e9, pk: 9, noise: 0.01, jit: 0.02 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px", role: "img", "aria-label": "Eye diagram: two unit intervals of the received waveform drawn on top of each other" });
    var cvP = el("canvas", { class: "plotcanvas", style: "height:140px", role: "img", "aria-label": "Pulse response with the cursors marked" }), out = el("div");

    function render() {
      var p = pulse(s.loss); if (s.eq) p = ctle(p, s.fz, s.pk);
      var m = 0, i, j; for (i = 1; i < p.length; i++) if (p[i] > p[m]) m = i;
      var ph = m % OS, c0 = Math.floor(m / OS), h = []; for (i = ph; i < p.length; i += OS) h.push(p[i]);
      var isi = 0; h.forEach(function (v, k) { if (k !== c0) isi += Math.abs(v); });
      var pda = (h[c0] - isi) / h[c0];
      // waveform: three periods of PRBS7, keep the middle one
      var nb = 127 * 3, n = nb * OS, y = new Float64Array(n), rng = 1;
      for (i = 0; i < nb; i++) { var sym = 2 * BITS[i % 127] - 1; for (j = 0; j < p.length && i * OS + j < n; j++) y[i * OS + j] += sym * p[j]; }
      function rnd() { rng = (rng * 16807) % 2147483647; return rng / 2147483647; }
      function gauss() { return Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()); }
      // eye height and width at each phase over the clean middle period
      var top = h[c0] * 1.6, open = 0, best = -1e9;
      for (var q = -OS / 2; q < OS / 2; q++) {     // phases around the cursor's, half a UI either side
        var lo1 = 1e9, hi0 = -1e9;
        for (i = 127; i < 254; i++) { var v = y[(i + c0) * OS + ph + q], b = BITS[i % 127]; if (b) lo1 = Math.min(lo1, v); else hi0 = Math.max(hi0, v); }
        if (lo1 - hi0 > 0) open++;
        if (q === 0) best = lo1 - hi0;
      }
      var g = P.setup(cv), c = g.c, L = 50, f = P.frame(c, { x: L, y: 8, w: g.W - L - 16, h: g.H - 40 }, { xr: [-1, 1], yr: [-top, top], xfmt: function (v) { return v + " UI"; }, yfmt: function (v) { return v.toFixed(2); }, ylabel: "volts (1 V sent)", nx: 4 });
      c.save(); c.beginPath(); c.rect(f.r.x, f.r.y, f.r.w, f.r.h); c.clip();
      c.strokeStyle = P.css("--analog"); c.globalAlpha = 0.28; c.lineWidth = 1;
      for (i = 127; i < 254; i++) {
        var jt = s.jit * gauss() * OS, base = (i + c0) * OS + ph;
        c.beginPath();
        for (j = -OS; j <= OS; j++) { var v2 = y[base + j] + s.noise * gauss(), xx = f.X((j - jt) / OS); if (j === -OS) c.moveTo(xx, f.Y(v2)); else c.lineTo(xx, f.Y(v2)); }
        c.stroke();
      }
      c.restore();
      P.vline(c, f, 0, P.css("--ok"));
      // pulse response
      var g2 = P.setup(cvP), c2 = g2.c, xs = [], ys = [];
      for (i = 0; i < Math.min(p.length, (c0 + 12) * OS); i++) { xs.push(i / OS - c0 - ph / OS); ys.push(p[i]); }
      var f2 = P.frame(c2, { x: L, y: 8, w: g2.W - L - 16, h: g2.H - 34 }, { xr: [-c0 - 1, 12], yr: [Math.min(0, Math.min.apply(null, ys)) - 0.1 * h[c0], 1.15 * h[c0]], xfmt: function (v) { return String(v); }, yfmt: function (v) { return v.toFixed(2); }, ylabel: "pulse", ny: 3 });
      P.trace(c2, f2, xs, ys, P.css("--digital"), 2);
      for (i = 0; i < Math.min(h.length, c0 + 12); i++) P.dot(c2, f2, i - c0, h[i], i === c0 ? P.css("--ok") : P.css("--analog"), 3.5);
      var msg;
      if (pda <= 0 && best <= 0) msg = "The eye is shut: the tails of earlier bits, the post-cursors, are larger than what is left of the main cursor. " + (s.eq ? "Add peaking or move the zero." : "Switch the CTLE on.");
      else if (pda <= 0) msg = "PRBS7 shows an open eye, but the worst case is closed: some longer pattern would make an error. A PRBS7 test is too kind to a channel with long tails; standards ask for PRBS31.";
      else if (s.eq && h[c0 + 1] < -0.03 * h[c0]) msg = "Too much peaking: the first post-cursor is negative. The CTLE now over-corrects and also amplifies noise.";
      else msg = "Open eye. The CTLE cannot remove all of the long skin-effect tail; a DFE (decision feedback) cancels the remaining post-cursors one by one.";
      out.innerHTML = "<div class='readout'><span>main cursor <b>" + h[c0].toFixed(3) + "</b></span><span>first post-cursor <b>" + (100 * h[c0 + 1] / h[c0]).toFixed(0) + " %</b></span><span>worst-case eye <b>" + (100 * pda).toFixed(0) + " %</b></span><span>PRBS7 eye <b>" + (best > 0 ? (100 * best / 2 / h[c0]).toFixed(0) + " %" : "shut") + "</b>, width <b>" + (open / OS).toFixed(2) + " UI</b></span></div><p class='simnote'>" + msg + "</p>";
    }
    root.appendChild(el("div", { class: "chips" }, [UI.seg([[0, "no equaliser"], [1, "CTLE"]], 1, function (v) { s.eq = v; render(); })]));
    root.appendChild(cv); root.appendChild(cvP);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("loss at 2.5 GHz", 0, 24, 0.5, s.loss, function (v) { return v.toFixed(1) + " dB"; }, function (v) { s.loss = v; render(); }),
      UI.slider("CTLE peaking", 0, 16, 0.5, s.pk, function (v) { return v.toFixed(1) + " dB"; }, function (v) { s.pk = v; render(); }),
      P.logSlider("CTLE zero", 0.2e9, 5e9, s.fz, function (v) { return P.si(v, "Hz"); }, function (v) { s.fz = v; render(); }),
      UI.slider("noise", 0, 0.05, 0.002, s.noise, function (v) { return (v * 1000).toFixed(0) + " mV rms"; }, function (v) { s.noise = v; render(); }),
      UI.slider("random jitter", 0, 0.08, 0.005, s.jit, function (v) { return v.toFixed(3) + " UI rms"; }, function (v) { s.jit = v; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="eye"]').forEach(init); });
})();
