/* D05 · Fixed-point explorer. Choose a Qm.n format, a value, a rounding mode and an
   overflow mode; see the stored bits, the error and the range. The multiply tab does a
   Q1.15 x Q1.15 product the way labs/d05/rtl/mac.sv does, and the noise tab measures the
   quantisation SQNR of a sine wave against the 6.02 dB-per-bit rule. */
(function () {
  "use strict";
  var el = UI.el;

  var ROUND = [["floor", "truncate (floor)"], ["half_up", "round half up"], ["even", "round half to even"], ["zero", "toward zero"]];
  function rnd(v, mode) {        // v in LSB units -> integer
    if (mode === "floor") return Math.floor(v);
    if (mode === "zero") return Math.trunc(v);
    if (mode === "half_up") return Math.floor(v + 0.5);
    var f = Math.floor(v), d = v - f;
    if (d > 0.5) return f + 1; if (d < 0.5) return f;
    return f % 2 === 0 ? f : f + 1;
  }
  function fit(code, W, ovf) {   // signed W-bit two's complement
    var lo = -Math.pow(2, W - 1), hi = Math.pow(2, W - 1) - 1;
    if (code >= lo && code <= hi) return { c: code, o: false };
    if (ovf === "sat") return { c: code > hi ? hi : lo, o: true };
    var m = Math.pow(2, W), w = ((code - lo) % m + m) % m + lo;
    return { c: w, o: true };
  }
  function bitsOf(code, W) { var s = []; var u = code < 0 ? code + Math.pow(2, W) : code; for (var i = W - 1; i >= 0; i--) s.push(Math.floor(u / Math.pow(2, i)) % 2); return s; }
  function bitRow(code, m, n) {
    var b = bitsOf(code, m + n);
    return "<div class='lbits'>" + b.map(function (x, k) {
      var pos = m + n - 1 - k, w = pos - n;
      return (k === m ? "<span class='qpoint'>.</span>" : "") + "<span class='lb" + (x ? " b1" : "") + (k === 0 ? " qsign" : "") + "' title='weight 2^" + w + "'><i>" + (w >= 0 ? (k === 0 ? "−" : "") + Math.pow(2, w) : "2" + toSup(w)) + "</i>" + x + "</span>";
    }).join("") + "</div>";
  }
  function toSup(w) { var m = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" }; return String(w).split("").map(function (c) { return m[c]; }).join(""); }

  /* ---------------- format tab ---------------- */
  function formatTab(root, state) {
    var out = el("div");
    var xIn = el("input", { type: "number", step: "any", class: "search mono", value: 0.7, style: "width:9rem", "aria-label": "value" });
    var mSl = UI.slider("integer bits m (incl. sign)", 1, 8, 1, state.m, function (v) { return v; }, function (v) { state.m = v; upd(); state.onfmt(); });
    var nSl = UI.slider("fraction bits n", 0, 15, 1, state.n, function (v) { return v; }, function (v) { state.n = v; upd(); state.onfmt(); });
    function upd() {
      var m = state.m, n = state.n, W = m + n, x = +xIn.value || 0, lsb = Math.pow(2, -n);
      var raw = rnd(x / lsb, state.round), f = fit(raw, W, state.ovf), val = f.c * lsb;
      var lo = -Math.pow(2, m - 1), hi = Math.pow(2, m - 1) - lsb;
      out.innerHTML = "<div class='readout'><span>format <b>Q" + m + "." + n + "</b> (" + W + " bits)</span><span>LSB = 2<sup>−" + n + "</sup> = <b>" + lsb.toPrecision(4) + "</b></span><span>range <b>[" + lo + ", " + +hi.toPrecision(6) + "]</b></span></div>" +
        bitRow(f.c, m, n) +
        "<table class='kv'><tr><th>stored integer</th><td>" + f.c + " (= value × 2<sup>" + n + "</sup>)</td></tr>" +
        "<tr><th>represents</th><td><b>" + +val.toPrecision(10) + "</b></td></tr>" +
        "<tr><th>error</th><td>" + (val - x).toPrecision(4) + (f.o ? "" : " (|error| ≤ " + (state.round === "floor" || state.round === "zero" ? "1" : "½") + " LSB)") + "</td></tr></table>" +
        (f.o ? "<div class='verdict bad'><b>Overflow.</b> " + x + " is outside the range. " + (state.ovf === "sat" ? "Saturation clamps it to the nearest end: a small, bounded error." : "Wrapping keeps only the low " + W + " bits: the value jumps to the other end of the range, a huge error (a positive signal becomes negative). This is what a plain adder does.") + "</div>" : "");
    }
    xIn.addEventListener("input", upd);
    var chips = el("div", { class: "chips" });
    [0.7, 0.1, -1, 0.999, 1.0, 2.75, -0.3, 0.5].forEach(function (v) { chips.appendChild(el("button", { type: "button", class: "chip", text: String(v), onclick: function () { xIn.value = v; upd(); } })); });
    root.appendChild(el("div", { class: "controls" }, [mSl, nSl]));
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "inlab", text: "value =" }), xIn, chips]));
    root.appendChild(out);
    state.updFormat = upd;
    upd();
  }

  /* ---------------- multiply tab ---------------- */
  function mulTab(root, state) {
    var aIn = el("input", { type: "number", step: "any", class: "search mono", value: 0.75, style: "width:8rem", "aria-label": "a" });
    var bIn = el("input", { type: "number", step: "any", class: "search mono", value: -0.5, style: "width:8rem", "aria-label": "b" });
    var out = el("div");
    function q15(x) { return fit(rnd(x * 32768, "half_up"), 16, "sat").c; }
    function upd() {
      var A = q15(+aIn.value || 0), B = q15(+bIn.value || 0), P = A * B;            // Q2.30, exact
      var r = rnd(P / 32768, state.round), f = fit(r, 16, state.ovf);
      out.innerHTML = "<table class='kv'><tr><th>a (Q1.15)</th><td>" + A + " → " + (A / 32768).toPrecision(6) + "</td></tr>" +
        "<tr><th>b (Q1.15)</th><td>" + B + " → " + (B / 32768).toPrecision(6) + "</td></tr>" +
        "<tr><th>a × b (Q2.30, 32 bits, exact)</th><td>" + P + " → " + (P / Math.pow(2, 30)).toPrecision(8) + "</td></tr>" +
        "<tr><th>back to Q1.15: drop 15 bits, " + ROUND.filter(function (x) { return x[0] === state.round; })[0][1] + ", " + (state.ovf === "sat" ? "saturate" : "wrap") + "</th><td><b>" + f.c + " → " + (f.c / 32768).toPrecision(6) + "</b></td></tr></table>" +
        bitRow(f.c, 1, 15) +
        (f.o ? "<div class='verdict bad'><b>(−1) × (−1) = +1 does not fit in Q1.15</b>, whose largest value is 1 − 2<sup>−15</sup>. It is the only product of two Q1.15 numbers that overflows. " + (state.ovf === "sat" ? "Saturated to 32767 (0.99997)." : "Wrapped to −32768 (−1.0): the sign is wrong.") + " This is why Q2.30 products keep 2 integer bits, and why the lab's accumulator has 8 more.</div>"
          : "<div class='verdict ok'>A Q1.15 × Q1.15 product is Q2.30: the integer bits add (1 + 1) and so do the fraction bits (15 + 15). The lab's MAC keeps all 30 fraction bits in the accumulator and rounds only once, at the output.</div>");
    }
    aIn.addEventListener("input", upd); bIn.addEventListener("input", upd);
    var chips = el("div", { class: "chips" });
    [[0.75, -0.5], [-1, -1], [-1, 0.99997], [0.5, 0.5], [0.0001, 0.0001]].forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip", text: p[0] + " × " + p[1], onclick: function () { aIn.value = p[0]; bIn.value = p[1]; upd(); } })); });
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "inlab", text: "a =" }), aIn, el("span", { class: "inlab", text: "b =" }), bIn]));
    root.appendChild(chips);
    root.appendChild(out);
    state.updMul = upd;
    upd();
  }

  /* ---------------- noise tab ---------------- */
  function noiseTab(root, state) {
    var cv = el("canvas", { class: "plotcanvas", height: 220 });
    var out = el("div");
    var amp = 0.9;
    function upd() {
      var n = state.n, m = state.m, lsb = Math.pow(2, -n), N = 4096, sp = 0, np = 0, xs = [], qs = [];
      var A = amp * Math.pow(2, m - 1);
      for (var i = 0; i < N; i++) {
        var x = A * Math.sin(2 * Math.PI * 37.3 * i / N + 0.3);
        var q = fit(rnd(x / lsb, state.round), m + n, state.ovf).c * lsb;
        sp += x * x; np += (q - x) * (q - x);
        if (i < 220) { xs.push(x); qs.push(q); }
      }
      var sqnr = 10 * Math.log10(sp / np), B = m + n, th = 6.02 * B + 1.76 + 20 * Math.log10(amp);
      var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 600, H = 220;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
      var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      var sc = (H / 2 - 12) / Math.pow(2, m - 1);
      function line(arr, col, step) {
        c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath();
        arr.forEach(function (v, i) { var x = i * W / arr.length, y = H / 2 - v * sc; if (!i) c.moveTo(x, y); else { if (step) c.lineTo(x, H / 2 - arr[i - 1] * sc); c.lineTo(x, y); } });
        c.stroke();
      }
      c.strokeStyle = Wave.css("--line"); c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
      line(xs, Wave.css("--ink-3"), false);
      line(qs, Wave.css("--digital"), true);
      out.innerHTML = "<div class='readout'><span>format <b>Q" + m + "." + n + "</b> = " + B + " bits</span><span>sine amplitude 90% of full scale</span><span>measured SQNR <b>" + sqnr.toFixed(1) + " dB</b></span><span>6.02·" + B + " + 1.76 − 0.9 = <b>" + th.toFixed(1) + " dB</b></span></div>" +
        "<p class='simnote'>Grey: the ideal sine. Blue: the stored value. Each extra bit halves the step and adds about 6 dB of signal-to-quantisation-noise ratio. " + (state.round === "floor" ? "Truncation also adds a DC bias of −½ LSB (the error is always negative), which an accumulator keeps adding up." : "") + " Change n on the Format tab.</p>";
    }
    root.appendChild(cv);
    root.appendChild(out);
    state.updNoise = upd;
    window.addEventListener("resize", upd);
    upd();
  }

  function init(root) {
    var state = { m: 1, n: 7, round: "half_up", ovf: "sat", onfmt: function () {} };
    var t1 = el("div"), t2 = el("div"), t3 = el("div");
    var all = function () { state.updFormat && state.updFormat(); state.updMul && state.updMul(); state.updNoise && state.updNoise(); };
    state.onfmt = function () { state.updNoise && state.updNoise(); };
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([["fmt", "Format"], ["mul", "Q1.15 multiply"], ["noise", "Quantisation noise"]], "fmt", function (v) { t1.hidden = v !== "fmt"; t2.hidden = v !== "mul"; t3.hidden = v !== "noise"; if (v === "noise") state.updNoise(); })
    ]));
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg(ROUND, state.round, function (v) { state.round = v; all(); }),
      UI.seg([["sat", "saturate"], ["wrap", "wrap"]], state.ovf, function (v) { state.ovf = v; all(); })
    ]));
    root.appendChild(t1); root.appendChild(t2); root.appendChild(t3);
    formatTab(t1, state); mulTab(t2, state); noiseTab(t3, state);
    t2.hidden = true; t3.hidden = true;
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="fixed"]').forEach(init);
  });
})();
