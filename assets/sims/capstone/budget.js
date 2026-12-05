/* Capstone · error budget of the 8-bit SAR ADC. The same model as the starter kit's
   model/sar_model.py: a capacitor DAC of 256 unit capacitors (bit i = 2^i units, plus one
   dummy) with sigma % random error per unit, comparator noise and offset; a coherent sine
   (63 periods in 1024 samples) is converted MSB first; ENOB from an FFT; DNL and INL from
   the DAC levels; Monte Carlo over 200 chips gives the yield against the specification. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var N = 8, CODES = 256, VREF = 1.8, LSB = VREF / CODES, NS = 1024, M = 63;
  var SPEC = { enob: 7.5, dnl: 0.5, inl: 1.0 };

  function rng(seed) {                         // mulberry32 + Box-Muller
    var a = seed >>> 0;
    function u() { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
    return { g: function () { var u1 = u() || 1e-12, u2 = u(); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); } };
  }
  function weights(sigma, r) {
    var unit = [], tot = 0, w = [];
    for (var j = 0; j < CODES; j++) { unit[j] = 1 + sigma / 100 * r.g(); tot += unit[j]; }
    for (var i = 0; i < N; i++) { var s = 0; for (j = (1 << i) - 1; j < (1 << (i + 1)) - 1; j++) s += unit[j]; w[i] = VREF * s / tot; }
    return w;
  }
  function convert(v, w, noise, offset, r) {
    var res = 0, vres = 0;
    for (var i = N - 1; i >= 0; i--) {
      var vt = vres + w[i], n = noise ? noise * r.g() : 0;
      if (v + (offset + n) * LSB >= vt) { res |= 1 << i; vres = vt; }
    }
    return res;
  }
  function fftPow(x) {                          // power spectrum of a real 1024-point record
    var n = x.length, re = x.slice(), im = new Array(n).fill(0), i, j, k, len;
    for (i = 1, j = 0; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var ar = re[i + k], ai = im[i + k], br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
          re[i + k] = ar + br; im[i + k] = ai + bi; re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
          var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
    var p = []; for (i = 0; i <= n / 2; i++) p[i] = re[i] * re[i] + im[i] * im[i];
    return p;
  }
  function chip(sigma, noise, offset, amp, seed) {
    var r = rng(seed), w = weights(sigma, r), vin = [], codes = [], mean = 0, i;
    for (i = 0; i < NS; i++) { vin[i] = VREF / 2 + amp * VREF / 2 * Math.sin(2 * Math.PI * M * i / NS); codes[i] = convert(vin[i], w, noise, offset, r); mean += codes[i]; }
    mean /= NS;
    var p = fftPow(codes.map(function (c) { return c - mean; })); p[0] = 0;
    var k = 0; for (i = 1; i < p.length; i++) if (p[i] > p[k]) k = i;
    var tot = 0, spur = 0; for (i = 0; i < p.length; i++) { tot += p[i]; if (i !== k && p[i] > spur) spur = p[i]; }
    var sndr = 10 * Math.log10(p[k] / (tot - p[k])), sfdr = 10 * Math.log10(p[k] / spur);
    // static errors: transition level of code c is the DAC level of code c
    var t = []; for (var c = 0; c < CODES; c++) { var v = 0; for (i = 0; i < N; i++) if (c >> i & 1) v += w[i]; t[c] = v; }
    var dnl = [], inl = [], missing = 0, dmax = 0, imax = 0;
    for (c = 1; c < CODES - 1; c++) { var d = (t[c + 1] - t[c]) / LSB - 1; dnl.push(d); if (d <= -1) missing++; dmax = Math.max(dmax, Math.abs(d)); }
    for (c = 1; c < CODES; c++) { var e = (t[c] - c * LSB) / LSB; inl.push(e); imax = Math.max(imax, Math.abs(e)); }
    var enob = (sndr - 1.76) / 6.02;
    return { vin: vin, codes: codes, p: p, sig: k, sndr: sndr, sfdr: sfdr, enob: enob, dnl: dnl, inl: inl, dmax: dmax, imax: imax, missing: missing,
      ok: enob >= SPEC.enob && dmax < SPEC.dnl && imax < SPEC.inl && !missing };
  }

  function init(root) {
    var s = { sigma: 2, noise: 0.1, offset: 0, amp: 0.98, seed: 1, view: "spec" };
    var cv = el("canvas", { class: "plotcanvas", style: "height:290px" }), out = el("div"), mcOut = el("div"), ctl = el("div", { class: "controls" });
    var mcCv = el("canvas", { class: "plotcanvas", style: "height:200px;display:none" });
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["spec", "Spectrum"], ["time", "Codes in time"], ["static", "DNL and INL"]], s.view, function (v) { s.view = v; render(); })]));
    root.appendChild(cv);
    ctl.appendChild(UI.slider("unit-capacitor mismatch σ (%)", 0, 10, 0.1, s.sigma, function (v) { return v.toFixed(1); }, function (v) { s.sigma = v; render(); }));
    ctl.appendChild(UI.slider("comparator noise (LSB rms)", 0, 1, 0.01, s.noise, function (v) { return v.toFixed(2); }, function (v) { s.noise = v; render(); }));
    ctl.appendChild(UI.slider("comparator offset (LSB)", -5, 5, 0.1, s.offset, function (v) { return v.toFixed(1); }, function (v) { s.offset = v; render(); }));
    ctl.appendChild(UI.slider("input amplitude (of full scale)", 0.1, 1.1, 0.01, s.amp, function (v) { return v.toFixed(2); }, function (v) { s.amp = v; render(); }));
    ctl.appendChild(UI.slider("chip number (random seed)", 1, 50, 1, s.seed, String, function (v) { s.seed = v; render(); }));
    root.appendChild(ctl); root.appendChild(out);
    var mcBtn = el("button", { type: "button", class: "btn small", text: "Monte Carlo: 200 chips with these settings" });
    root.appendChild(el("div", { class: "simbar" }, [mcBtn])); root.appendChild(mcCv); root.appendChild(mcOut);
    mcBtn.addEventListener("click", monteCarlo);

    function render() {
      var r = chip(s.sigma, s.noise, s.offset, s.amp, s.seed);
      var g = P.setup(cv), c = g.c, L = 58, w = g.W - L - 16, f;
      if (s.view === "spec") {
        var xs = [], ys = [], mx = r.p[r.sig];
        for (var i = 1; i < r.p.length; i++) { xs.push(i / NS); ys.push(10 * Math.log10(r.p[i] / mx + 1e-14)); }
        f = P.frame(c, { x: L, y: 12, w: w, h: 240 }, { xr: [0, 0.5], yr: [-110, 5], xlabel: "frequency / fs", ylabel: "dB below the signal",
          xfmt: function (v) { return v.toFixed(2); }, yfmt: function (v) { return v.toFixed(0); } });
        P.trace(c, f, xs, ys, P.css("--analog"), 1.1);
        P.trace(c, f, [0, 0.5], [-(6.02 * 8 + 1.76 + 10 * Math.log10(NS / 2)), -(6.02 * 8 + 1.76 + 10 * Math.log10(NS / 2))], P.css("--ink"), 1.6, [6, 4]);
        P.label(c, L + w - 8, 26, "dashed: ideal 8-bit noise floor per bin (−77 dB)", P.css("--ink-2"), "right");
      } else if (s.view === "time") {
        var K = 96, tx = [], tv = [], tc = [];
        for (var k = 0; k < K; k++) { tx.push(k); tv.push(r.vin[k] / LSB); tc.push(r.codes[k]); }
        f = P.frame(c, { x: L, y: 12, w: w, h: 240 }, { xr: [0, K - 1], yr: [-8, 264], xlabel: "sample", ylabel: "code (vin in LSB)",
          xfmt: function (v) { return v.toFixed(0); }, yfmt: function (v) { return v.toFixed(0); } });
        P.trace(c, f, tx, tv, P.css("--ink-3"), 1.2, [4, 3]);
        P.trace(c, f, tx, tc, P.css("--digital"), 1.8);
        P.label(c, L + 8, 26, "dashed: vin / LSB    solid: output code (first 96 of 1024 samples)", P.css("--ink-2"));
      } else {
        var cx = []; for (var q = 1; q <= r.inl.length; q++) cx.push(q);
        var lim = Math.max(1.2, r.dmax * 1.15, r.imax * 1.15);
        f = P.frame(c, { x: L, y: 12, w: w, h: 240 }, { xr: [0, 256], yr: [-lim, lim], xlabel: "code", ylabel: "LSB",
          xfmt: function (v) { return v.toFixed(0); }, yfmt: function (v) { return v.toFixed(1); } });
        P.hline(c, f, SPEC.dnl, P.css("--warn")); P.hline(c, f, -SPEC.dnl, P.css("--warn"));
        P.trace(c, f, cx.slice(0, r.dnl.length), r.dnl, P.css("--analog"), 1.2);
        P.trace(c, f, cx, r.inl, P.css("--digital"), 1.8);
        P.label(c, L + 8, 26, "DNL (thin)   INL (thick)   orange: DNL limit ±0.5 LSB", P.css("--ink-2"));
      }
      var col = function (good) { return "var(" + (good ? "--ok" : "--warn") + ")"; };
      out.innerHTML = "<div class='readout'>" +
        "<span>ENOB <b style='color:" + col(r.enob >= SPEC.enob) + "'>" + r.enob.toFixed(2) + "</b> (≥ 7.5)</span>" +
        "<span>SNDR <b>" + r.sndr.toFixed(1) + " dB</b></span><span>SFDR <b>" + r.sfdr.toFixed(1) + " dB</b></span>" +
        "<span>|DNL| max <b style='color:" + col(r.dmax < SPEC.dnl) + "'>" + r.dmax.toFixed(2) + "</b> (< 0.5)</span>" +
        "<span>|INL| max <b style='color:" + col(r.imax < SPEC.inl) + "'>" + r.imax.toFixed(2) + "</b> (< 1)</span>" +
        "<span>missing codes <b>" + r.missing + "</b></span>" +
        "<span>this chip: <b style='color:" + col(r.ok) + "'>" + (r.ok ? "meets spec" : "fails") + "</b></span></div>" +
        "<p class='simnote'>" + note(r) + "</p>";
    }
    function note(r) {
      if (s.amp > 1.0) return "The input goes beyond 0 … VREF: the codes clip at 0 and 255, and the clipped peaks put harmonics all over the spectrum. Real systems keep a margin below full scale.";
      if (Math.abs(s.offset) > 0.05 && s.sigma < 0.05 && s.noise < 0.005) return "Offset alone shifts every code by the same amount: the spectrum and ENOB do not change at all, only the DC level. That is why offset is specified separately, and often trimmed or calibrated away.";
      if (s.noise >= 0.3) return "Comparator noise above about 0.25 LSB rms costs more than the 0.5 bit the spec leaves: quantization noise is LSB²/12 = 0.083 LSB², so 0.3 LSB rms (0.09 LSB²) already doubles the total noise power.";
      if (s.sigma >= 3) return "With large unit mismatch the MSB capacitor (128 units) is far from 128/256 of the total: the code at mid-scale jumps, DNL exceeds 0.5 LSB and some chips miss codes. Open the DNL view: the biggest errors sit at the major transitions, 127 → 128, 63 → 64, 191 → 192.";
      return "Move the sliders and the chip number. One chip passing is not enough: press Monte Carlo to see how many of 200 chips meet the spec. The yield, not a single good chip, decides the unit-capacitor size and the comparator's noise budget.";
    }
    function monteCarlo() {
      var en = [], pass = 0, worst = 99;
      for (var k = 1; k <= 200; k++) { var r = chip(s.sigma, s.noise, s.offset, s.amp, 1000 + k); en.push(r.enob); if (r.ok) pass++; worst = Math.min(worst, r.enob); }
      mcCv.style.display = "";
      var g = P.setup(mcCv), c = g.c, L = 58, w = g.W - L - 16;
      var lo = Math.min(6, Math.floor(worst * 4) / 4), bins = [], bw = 0.05, nb = Math.ceil((8.05 - lo) / bw);
      for (var b = 0; b < nb; b++) bins[b] = 0;
      en.forEach(function (e) { var b = Math.min(nb - 1, Math.max(0, Math.floor((e - lo) / bw))); bins[b]++; });
      var top = Math.max.apply(null, bins) * 1.15;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 150 }, { xr: [lo, lo + nb * bw], yr: [0, top], xlabel: "ENOB (bits)", ylabel: "chips",
        xfmt: function (v) { return v.toFixed(1); }, yfmt: function (v) { return v.toFixed(0); } });
      c.fillStyle = P.css("--analog");
      bins.forEach(function (n, b) { if (!n) return; var x0 = f.X(lo + b * bw), x1 = f.X(lo + (b + 1) * bw); c.fillRect(x0 + 1, f.Y(n), x1 - x0 - 2, f.Y(0) - f.Y(n)); });
      P.vline(c, f, SPEC.enob, P.css("--warn"));
      mcOut.innerHTML = "<div class='readout'><span>200 chips: yield <b style='color:var(" + (pass >= 190 ? "--ok" : "--warn") + ")'>" + (pass / 2).toFixed(1) + " %</b></span>" +
        "<span>mean ENOB <b>" + (en.reduce(function (a, b) { return a + b; }, 0) / 200).toFixed(2) + "</b></span><span>worst <b>" + worst.toFixed(2) + "</b></span></div>" +
        "<p class='simnote'>Yield counts chips that meet ENOB, DNL, INL and have no missing codes. The orange line is the ENOB limit. Change σ or the noise and run it again: this is milestone M1, done in a minute.</p>";
    }
    render(); window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="cap-budget"]').forEach(init);
  });
})();
