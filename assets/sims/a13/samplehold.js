/* A13 · Sample-and-hold. A MOS switch (square law, VDD 1.8 V, VT 0.5 V) tracks a sine onto CH for half of each
   sampling period and holds for the other half. Every held sample gets a random kT/C error (300 K). 1024 coherent
   samples go through an FFT: noise floor, harmonics, SNR, THD, SNDR and ENOB.
   NMOS: gate at VDD. Bootstrapped: gate at vin + VGS, with VGS from the lab's charge-sharing formula. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var VDD = 1.8, VT = 0.5, N = 1024, KT = 1.380649e-23 * 300, STEPS = 160;

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function fft(re, im) {
    var n = re.length, i, j = 0, k, t;
    for (i = 1; i < n; i++) { var b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) {
      var a = -2 * Math.PI / len;
      for (i = 0; i < n; i += len) for (k = 0; k < len / 2; k++) {
        var wr = Math.cos(a * k), wi = Math.sin(a * k), x = i + k, y = x + len / 2;
        var tr = re[y] * wr - im[y] * wi, ti = re[y] * wi + im[y] * wr;
        re[y] = re[x] - tr; im[y] = im[x] - ti; re[x] += tr; im[x] += ti;
      }
    }
  }

  function init(root) {
    var s = { ch: 1e-12, k: 2e-3, fs: 20e6, ratio: 0.453, amp: 0.3, boot: false, noise: true, seed: 7 }, CM = 0.6;
    var cvT = el("canvas", { class: "plotcanvas", style: "height:215px", role: "img", "aria-label": "Input and sampled waveform" });
    var cvF = el("canvas", { class: "plotcanvas", style: "height:265px", role: "img", "aria-label": "Spectrum of the held samples" });
    var out = el("div");
    function pos(x) { return x > 0 ? x : 0; }
    function simulate() {
      var m = Math.max(1, Math.round(s.ratio * N)); if (m % 2 === 0) m += 1; if (m > N / 2 - 1) m = N / 2 - 1;
      var fin = m / N * s.fs, T = 1 / s.fs, dt = T / 2 / STEPS, w = 2 * Math.PI * fin;
      var v = CM, rnd = rng(s.seed), sig = s.noise ? Math.sqrt(KT / s.ch) : 0, smp = [], ts = [], vi = [], vo = [], WARM = 4, SHOW = 6;
      for (var n = 0; n < N + WARM; n++) {
        for (var j = 0; j < STEPS; j++) {
          var t = n * T + (j + 0.5) * dt, x = CM + s.amp * Math.sin(w * t);
          var vg = s.boot ? x + (1.05 * VDD - 0.1 * x) / 1.1 : VDD;      // CB 1 pF, 50 fF on each plate node
          // exact square-law current of a switch with gate vg between x and v, as a conductance
          var a = pos(vg - VT - v), b = pos(vg - VT - x), d = x - v;
          var G = Math.abs(d) < 1e-9 ? s.k * a : s.k * (a * a - b * b) / 2 / d;
          v = x - d * Math.exp(-G * dt / s.ch);
          if (n >= WARM && n < WARM + SHOW && j % 4 === 0) { ts.push((n - WARM) * T + j * dt); vi.push(x); vo.push(v); }
        }
        var u1 = rnd(), u2 = rnd(); // Box-Muller
        v += sig * Math.sqrt(-2 * Math.log(u1 + 1e-12)) * Math.cos(2 * Math.PI * u2);
        if (n >= WARM) smp.push(v);
        if (n >= WARM && n < WARM + SHOW) for (j = 0; j < STEPS; j += 4) { t = (n + 0.5) * T + j * dt; ts.push(t - WARM * T); vi.push(CM + s.amp * Math.sin(w * t)); vo.push(v); }
      }
      return { m: m, fin: fin, smp: smp, ts: ts, vi: vi, vo: vo, sig: sig, T: T, show: SHOW };
    }
    function render() {
      var r = simulate(), re = r.smp.slice(), im = re.map(function () { return 0; });
      fft(re, im);
      var pw = []; for (var i = 0; i <= N / 2; i++) pw.push(2 * (re[i] * re[i] + im[i] * im[i]) / N / N);
      var ps = pw[r.m], harm = {}, pd = 0, pn = 0;
      for (var h = 2; h <= 7; h++) { var b = (h * r.m) % N; b = Math.min(b, N - b); if (b > 0 && b !== r.m) harm[b] = h; }
      for (i = 1; i <= N / 2; i++) if (i !== r.m) { if (harm[i]) pd += pw[i]; else pn += pw[i]; }
      var snr = s.noise ? 10 * Math.log10(ps / pn) : null, thd = 10 * Math.log10(pd / ps + 1e-20), sndr = 10 * Math.log10(ps / (pn + pd + 1e-24));
      var g = P.setup(cvT), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 8, w: w, h: 162 }, { xr: [0, r.show * r.T], yr: [CM - s.amp * 1.25, CM + s.amp * 1.25], xlabel: "time (s): track, then hold, in each sampling period", ylabel: "V", yfmt: function (v) { return v.toFixed(2); } });
      for (i = 0; i < r.show; i++) { c.save(); c.globalAlpha = 0.08; c.fillStyle = P.css("--analog"); c.fillRect(f.X(i * r.T), f.r.y, f.X(r.T / 2) - f.X(0), f.r.h); c.restore(); }
      P.trace(c, f, r.ts, r.vi, P.css("--ink-3"), 1.4);
      P.trace(c, f, r.ts, r.vo, P.css("--analog"), 2.4);
      var gf = P.setup(cvF), cf = gf.c, fx = [], fy = [];
      for (i = 1; i <= N / 2; i++) { fx.push(i * s.fs / N); fy.push(Math.max(-130, 10 * Math.log10(pw[i] / ps + 1e-20))); }
      var ff = P.frame(cf, { x: L, y: 8, w: w, h: 212 }, { xr: [0, s.fs / 2], yr: [-130, 5], xlabel: "frequency (Hz)", ylabel: "dBc", yticks: [-120, -90, -60, -30, 0] });
      P.trace(cf, ff, fx, fy, P.css("--digital"), 1.3);
      Object.keys(harm).forEach(function (b) {
        var y = 10 * Math.log10(pw[b] / ps + 1e-20);
        if (y < -85 || harm[b] > 5) return;
        P.dot(cf, ff, b * s.fs / N, y, P.css("--warn"), 4);
        P.label(cf, ff.X(b * s.fs / N) + 6, ff.Y(y) - 5, "HD" + harm[b], P.css("--warn"));
      });
      var kt = Math.sqrt(KT / s.ch), worse = s.noise && pn > pd;
      out.innerHTML = "<div class='readout'><span>f<sub>in</sub> = <b>" + P.si(r.fin, "Hz") + "</b></span><span>√(kT/C) = <b>" + P.si(kt, "V") + "</b> rms</span>" +
        "<span>SNR <b>" + (snr === null ? "noise off" : snr.toFixed(1) + " dB") + "</b></span><span>THD <b>" + thd.toFixed(1) + " dB</b></span><span>SNDR <b>" + sndr.toFixed(1) + " dB</b></span><span>ENOB <b>" + ((sndr - 1.76) / 6.02).toFixed(1) + " bits</b></span></div>" +
        "<p class='simnote'>" + (worse ? "Noise dominates: a larger C<sub>H</sub> helps, 3 dB for each doubling. A better switch would not." :
          "Distortion dominates: " + (s.boot ? "what is left comes from the bootstrap's parasitics and the switch's RC. Lower C<sub>H</sub>, widen the switch or slow the input." : "the switch resistance changes with the signal. A larger C<sub>H</sub> makes it worse; bootstrapping the gate fixes it.")) + "</p>";
    }
    var sl = {
      ch: P.logSlider("CH", 10e-15, 20e-12, s.ch, function (v) { return P.si(v, "F"); }, function (v) { s.ch = v; render(); }),
      k: P.logSlider("switch k = KP·W/L", 0.2e-3, 20e-3, s.k, function (v) { return P.si(v, "A/V²"); }, function (v) { s.k = v; render(); }),
      fs: P.logSlider("sampling rate", 1e6, 200e6, s.fs, function (v) { return P.si(v, "Hz"); }, function (v) { s.fs = v; render(); }),
      ratio: UI.slider("fin / fs", 0.01, 0.49, 0.001, s.ratio, function (v) { return v.toFixed(3); }, function (v) { s.ratio = v; render(); }),
      amp: UI.slider("amplitude", 0.05, 0.55, 0.01, s.amp, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.amp = v; render(); })
    };
    var chips = el("div", { class: "chips" }, [
      UI.seg([["n", "NMOS switch"], ["b", "bootstrapped"]], "n", function (v) { s.boot = v === "b"; render(); }),
      UI.seg([["on", "kT/C noise on"], ["off", "off"]], "on", function (v) { s.noise = v === "on"; render(); }),
      el("button", { type: "button", class: "chip", text: "New noise", onclick: function () { s.seed += 1; render(); } })
    ]);
    root.appendChild(chips); root.appendChild(cvT); root.appendChild(cvF);
    root.appendChild(el("div", { class: "controls" }, [sl.ch, sl.k, sl.fs, sl.ratio, sl.amp])); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="samplehold"]').forEach(init); });
})();
