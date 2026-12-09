/* A14: FFT test of a SAR or pipeline ADC: SNDR, ENOB, SFDR. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, N = 4096, M = 479;
  function rng(seed) { var a = seed * 2654435761 >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { return function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }; }
  function fft(re, im) {
    var n = re.length, i, j = 0, len, k;
    for (i = 1; i < n; i++) { var b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (len = 2; len <= n; len <<= 1) for (i = 0; i < n; i += len) for (k = 0; k < len / 2; k++) {
      var a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a), q = i + k + len / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
      re[q] = re[i + k] - x; im[q] = im[i + k] - y; re[i + k] += x; im[i + k] += y;
    }
  }

  function init(root) {
    var s = { arch: "sar", n: 8, mis: 0, noise: 0, amp: 0, gain: 2, off: 0, coh: true, seed: 3 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px", role: "img", "aria-label": "Output spectrum of the ADC in dB relative to full scale" });
    var out = el("div");

    function convert() {
      var g = gauss(rng(s.seed)), k, i, w = [], tot = 0, L = 1 << s.n, off = [];
      for (k = 0; k < s.n; k++) { w.push((1 << k) + s.mis / 100 * Math.sqrt(1 << k) * g()); tot += w[k]; }
      tot += 1;
      for (k = 0; k < s.n; k++) off.push((k % 2 ? -1 : 1) * s.off);
      var gn = gauss(rng(s.seed + 77)), A = 0.499 * Math.pow(10, s.amp / 20), cyc = s.coh ? M : M + 0.5, y = [];
      for (i = 0; i < N; i++) {
        var v = 0.5 + A * Math.sin(2 * Math.PI * cyc * i / N + 0.1) + s.noise / L * gn(), acc = 0, code = 0;
        if (s.arch === "sar") {
          for (k = s.n - 1; k >= 0; k--) if (v * tot >= acc + w[k]) { acc += w[k]; code += 1 << k; }
          y.push((code + 0.5) / L * 2 - 1);
        } else {
          var x = Math.max(-1, Math.min(1, 2 * v - 1)), o = 0, st = s.n - 2, d;
          for (k = 0; k < st; k++) {
            d = s.arch === "p1" ? (x > off[k] ? 1 : -1) : (x > 0.25 + off[k] ? 1 : x < -0.25 + off[k] ? -1 : 0);
            o += d / (2 << k); x = s.gain * x - d;
          }
          y.push(o + (x < -0.5 ? -0.75 : x < 0 ? -0.25 : x < 0.5 ? 0.25 : 0.75) / (1 << st));
        }
      }
      return y;
    }
    function render() {
      var re = convert(), m = re.reduce(function (a, b) { return a + b; }, 0) / N, i, h;
      re = re.map(function (v) { return v - m; });
      var im = re.map(function () { return 0; });
      fft(re, im);
      var p = []; for (i = 0; i < N / 2; i++) p.push(4 * (re[i] * re[i] + im[i] * im[i]) / N / N);
      var rest = 0, spur = 1;
      for (i = 1; i < N / 2; i++) if (i !== M) { rest += p[i]; if (p[i] > p[spur]) spur = i; }
      var sndr = 10 * Math.log10(p[M] / rest), sfdr = 10 * Math.log10(p[M] / p[spur]), enob = (sndr - 1.76) / 6.02;
      var g = P.setup(cv), c = g.c, f = P.frame(c, { x: 58, y: 10, w: g.W - 74, h: g.H - 52 }, { xr: [0, 0.5], yr: [-120, 5], xlabel: "frequency / fs", ylabel: "dBFS", yticks: [-120, -90, -60, -30, 0], xfmt: function (v) { return v.toFixed(1); }, nx: 5 });
      var fx = [], fy = []; for (i = 1; i < N / 2; i++) { fx.push(i / N); fy.push(Math.max(-120, 10 * Math.log10(p[i] + 1e-13))); }
      P.trace(c, f, fx, fy, P.css("--digital"), 1.1);
      var sy = 10 * Math.log10(p[spur] + 1e-13), har = null;
      for (h = 2; h <= 9; h++) { var b = (h * M) % N; if (Math.min(b, N - b) === spur) har = h; }
      P.dot(c, f, spur / N, sy, P.css("--warn"), 4);
      P.label(c, f.X(spur / N) + (spur > N * 0.38 ? -8 : 8), f.Y(sy) - 6, har ? "HD" + har : "largest spur", P.css("--warn"), spur > N * 0.38 ? "right" : "left");
      P.label(c, f.X(M / N) + 6, f.r.y + 14, "signal", P.css("--digital"));
      var ideal = 6.02 * s.n + 1.76, msg;
      if (!s.coh) msg = "479½ periods fit the record, so its two ends do not meet and the sine's energy leaks into every bin. The converter has not changed; the test is wrong. Use a whole number of periods, or a window.";
      else if (s.amp > 0) msg = "The sine exceeds full scale and the ADC clips. The result is odd harmonics.";
      else if (enob > s.n - 0.15) msg = "As good as " + s.n + " bits allow. What remains is quantisation error, spread over all frequencies.";
      else if (s.amp < -1 && ideal + s.amp - sndr < 1) msg = "The quantisation noise stays and the signal shrinks, so SNDR falls 1 dB per dB.";
      else if (s.arch === "sar") msg = s.noise >= s.mis * 0.3 ? "Random noise raises the whole floor evenly." : "Capacitor errors are the same on every conversion, so they make harmonics rather than noise.";
      else if (s.arch === "p1" && s.off > 0) msg = "With one bit per stage, an offset lets the residue leave the next stage's range, and that information is lost. Switch to 1.5 bits.";
      else if (s.arch === "p15" && s.off > 0.25) msg = "The offset is beyond V<sub>REF</sub>/4, the most that the redundancy can absorb.";
      else msg = "Each stage should double its residue. With the wrong gain, the stages no longer fit together.";
      out.innerHTML = "<div class='readout'><span>SNDR <b>" + sndr.toFixed(1) + " dB</b></span><span>ENOB <b>" + enob.toFixed(2) + " bits</b></span><span>SFDR <b>" + sfdr.toFixed(1) + " dB</b></span><span>ideal SNDR <b>" + ideal.toFixed(1) + " dB</b></span></div><p class='simnote'>" + msg + "</p>";
      [sl.mis].forEach(function (l) { l.style.display = s.arch === "sar" ? "" : "none"; });
      [sl.off, sl.gain].forEach(function (l) { l.style.display = s.arch === "sar" ? "none" : ""; });
    }
    var sl = {
      n: UI.slider("bits", 4, 12, 1, s.n, String, function (v) { s.n = v; render(); }),
      noise: UI.slider("input noise", 0, 2, 0.05, 0, function (v) { return v.toFixed(2) + " LSB rms"; }, function (v) { s.noise = v; render(); }),
      amp: UI.slider("amplitude", -40, 2, 0.5, 0, function (v) { return v.toFixed(1) + " dBFS"; }, function (v) { s.amp = v; render(); }),
      mis: UI.slider("capacitor mismatch σ", 0, 20, 0.5, 0, function (v) { return v.toFixed(1) + " %"; }, function (v) { s.mis = v; render(); }),
      off: UI.slider("comparator offset / VREF", 0, 0.4, 0.01, 0, function (v) { return "±" + v.toFixed(2); }, function (v) { s.off = v; render(); }),
      gain: UI.slider("stage gain", 1.8, 2, 0.005, 2, function (v) { return v.toFixed(3); }, function (v) { s.gain = v; render(); })
    };
    root.appendChild(el("div", { class: "chips" }, [
      UI.seg([["sar", "SAR"], ["p15", "pipeline, 1.5-bit"], ["p1", "pipeline, 1-bit"]], "sar", function (v) { s.arch = v; render(); }),
      UI.seg([["y", "coherent"], ["n", "not coherent"]], "y", function (v) { s.coh = v === "y"; render(); }),
      el("button", { type: "button", class: "chip", text: "Another chip", onclick: function () { s.seed += 1; render(); } })
    ]));
    root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [sl.n, sl.noise, sl.amp, sl.mis, sl.off, sl.gain])); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="enob"]').forEach(init); });
})();
