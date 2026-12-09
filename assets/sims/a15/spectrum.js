/* A15: noise-shaped spectrum and in-band SNDR of sigma-delta modulators. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, N = 16384;
  function fft(re, im) {
    var n = re.length, i, j = 0, len, k;
    for (i = 1; i < n; i++) { var b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (len = 2; len <= n; len <<= 1) for (k = 0; k < len / 2; k++) {
      var a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a);
      for (i = 0; i < n; i += len) { var q = i + k + len / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[i + k] - x; im[q] = im[i + k] - y; re[i + k] += x; im[i + k] += y; }
    }
  }
  function quant(x, lv) { if (lv === 2) return x >= 0 ? 1 : -1; var q = 2 / (lv - 1); return Math.max(-1, Math.min(1, Math.floor((x + 1) / q + 0.5) * q - 1)); }

  function init(root) {
    var s = { ord: 2, lv: 2, osr: 64, amp: 0.5, gain: 1000 }, M = 13;
    var cv = el("canvas", { class: "plotcanvas", style: "height:320px", role: "img", "aria-label": "Output spectrum on a logarithmic frequency axis with the signal band shaded" }), out = el("div");

    function bits() {
      var a = 0, b = 0, v = [], i, p1 = 1 - 1 / s.gain, p2 = 1 - 0.5 / s.gain;
      for (i = 0; i < N; i++) {
        var u = s.amp * Math.sin(2 * Math.PI * M * i / N), y;
        if (s.ord === 0) y = quant(u, s.lv);
        else if (s.ord === 1) { y = quant(a, s.lv); a = p1 * a + u - y; }
        else { y = quant(4 * b, s.lv); var a0 = p2 * a + 0.5 * (u - y), b0 = p2 * b + 0.5 * (a - y); a = a0; b = b0; }
        v.push(y);
      }
      return v;
    }
    function render() {
      var re = bits(), im = [], i; for (i = 0; i < N; i++) { re[i] *= 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); im.push(0); }
      fft(re, im);
      var p = []; for (i = 0; i < N / 2; i++) p.push((re[i] * re[i] + im[i] * im[i]) * 16 / N / N);
      var top = Math.min(N / 2 - 1, Math.floor(N / 2 / s.osr)), sig = 0, nz = 0;
      for (i = 3; i <= top; i++) if (Math.abs(i - M) <= 2) sig += p[i]; else nz += p[i];
      var sndr = 10 * Math.log10(sig / nz), enob = (sndr - 1.76) / 6.02;
      var ideal = s.ord ? 10 * Math.log10(s.amp * s.amp / 2 / (Math.pow(2 / (s.lv - 1), 2) / 12 * Math.pow(Math.PI, 2 * s.ord) / ((2 * s.ord + 1) * Math.pow(s.osr, 2 * s.ord + 1)))) : null;
      var g = P.setup(cv), c = g.c, f = P.frame(c, { x: 58, y: 10, w: g.W - 76, h: g.H - 52 }, { xr: [3 / N, 0.5], yr: [-160, 5], xlog: true, xlabel: "frequency / fs", ylabel: "dBFS", yticks: [-150, -120, -90, -60, -30, 0], xfmt: function (v) { return String(+v.toPrecision(1)); } });
      c.save(); c.globalAlpha = 0.12; c.fillStyle = P.css("--ok"); var xe = f.X(0.5 / s.osr); c.fillRect(f.r.x, f.r.y, xe - f.r.x, f.r.h); c.restore();
      P.vline(c, f, 0.5 / s.osr, P.css("--ok"));
      var fx = [], fy = []; for (i = 3; i < N / 2; i++) { fx.push(i / N); fy.push(10 * Math.log10(p[i] + 1e-17)); }
      P.trace(c, f, fx, fy, P.css("--digital"), 1);
      if (s.ord) { // white noise before shaping, per bin of a Hann-windowed spectrum, times |NTF|^2
        var lx = P.logspace(3 / N, 0.5, 160), q2 = Math.pow(2 / (s.lv - 1), 2) / 12;
        P.trace(c, f, lx, lx.map(function (w) { return 10 * Math.log10(q2 * 12 / N * 0.5 * Math.pow(2 * Math.sin(Math.PI * w), 2 * s.ord)); }), P.css("--analog"), 2, [6, 4]);
      }
      var wide = xe - f.r.x > 120; P.label(c, wide ? f.r.x + 6 : xe + 5, f.r.y + 15, "signal band", P.css("--ok"));
      var msg;
      if (s.ord === 0) msg = "No feedback. The error of a coarse quantiser follows the signal, so it appears as harmonics, many of them inside the band. Oversampling alone hardly helps.";
      else if (s.gain < s.osr / 4) msg = "Low op-amp gain: the integrators leak, so at low frequency the noise is no longer suppressed. Look for the flat bottom at the left.";
      else if (s.amp > 0.85 && s.lv === 2) msg = "Near full scale a 1-bit quantiser overloads and noise and distortion rise. Real designs stop at 0.5 to 0.7 of V<sub>REF</sub>.";
      else msg = "Noise rises " + (s.ord * 20) + " dB per decade, as the dashed line predicts. The filter that follows removes all that lies to the right of the band.";
      out.innerHTML = "<div class='readout'><span>SNDR in the band <b>" + sndr.toFixed(1) + " dB</b></span><span>ENOB <b>" + enob.toFixed(1) + " bits</b></span>" + (ideal !== null ? "<span>linear theory <b>" + ideal.toFixed(1) + " dB</b></span>" : "") + "<span>output rate <b>f<sub>S</sub>/" + s.osr + "</b></span></div><p class='simnote'>" + msg + "</p>";
    }
    var osrs = [8, 16, 32, 64, 128, 256];
    root.appendChild(el("div", { class: "chips" }, [
      UI.seg([[0, "no feedback"], [1, "1st order"], [2, "2nd order"]], 2, function (v) { s.ord = v; render(); }),
      UI.seg([[2, "1-bit"], [4, "2-bit"], [16, "4-bit"]], 2, function (v) { s.lv = v; render(); })
    ]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("OSR", 0, 5, 1, 3, function (v) { return String(osrs[v]); }, function (v) { s.osr = osrs[v]; render(); }),
      UI.slider("amplitude / VREF", 0.01, 1, 0.01, s.amp, function (v) { return v.toFixed(2); }, function (v) { s.amp = v; render(); }),
      P.logSlider("op-amp gain", 5, 10000, 1000, function (v) { return v.toFixed(0); }, function (v) { s.gain = v; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="sdspectrum"]').forEach(init); });
})();
