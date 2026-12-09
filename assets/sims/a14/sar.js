/* A14: the SAR binary search, one bit per step. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, VREF = 1.8;

  function init(root) {
    var s = { n: 8, vin: 1.234, os: 0, step: 0, wrong: false }, timer = null;
    var cv = el("canvas", { class: "plotcanvas", style: "height:310px", role: "img", "aria-label": "DAC voltage against comparison number, closing in on the input" });
    var out = el("div");

    function convert() {
      var acc = 0, tr = [], k, N = 1 << s.n;
      for (k = s.n - 1; k >= 0; k--) {
        var t = acc + (1 << k), keep = s.vin + s.os / 1000 >= t * VREF / N, flip = s.wrong && k === s.n - 2;
        if (flip) keep = !keep;
        tr.push({ bit: k, before: acc, t: t, keep: keep, flip: flip });
        if (keep) acc = t;
      }
      return { tr: tr, code: acc, N: N };
    }
    function render() {
      var r = convert(), n = s.n, N = r.N, g = P.setup(cv), c = g.c, V = function (x) { return x * VREF / N; };
      var f = P.frame(c, { x: 54, y: 24, w: g.W - 70, h: g.H - 66 }, { xr: [0, n], yr: [0, VREF], xlabel: "comparison", ylabel: "V", nx: n, xfmt: function (v) { return v < n && v % 1 === 0 ? "      " + (v + 1) : ""; }, yfmt: function (v) { return v.toFixed(1); } });
      var i, hi;
      for (i = 0; i < s.step; i++) {
        var q = r.tr[i], lo = q.before; hi = q.before + (2 << q.bit);
        c.save(); c.globalAlpha = 0.13; c.fillStyle = P.css("--analog");
        c.fillRect(f.X(i), f.Y(V(hi)), f.X(i + 1) - f.X(i), f.Y(V(lo)) - f.Y(V(hi))); c.restore();
        P.trace(c, f, [i, i + 1], [V(q.t), V(q.t)], q.flip ? P.css("--warn") : P.css("--analog"), 3);
        if (i + 1 < s.step) P.trace(c, f, [i + 1, i + 1], [V(q.t), V(r.tr[i + 1].t)], P.css("--analog"), 1.2);
        P.label(c, (f.X(i) + f.X(i + 1)) / 2, 15, q.keep ? "1" : "0", q.flip ? P.css("--warn") : P.css("--ink"), "center");
      }
      P.hline(c, f, s.vin, P.css("--digital"), [6, 3]);
      P.label(c, f.r.x + f.r.w - 6, f.Y(s.vin) + (s.vin > VREF * 0.9 ? 15 : -6), "vin", P.css("--digital"), "right");
      var ideal = Math.min(N - 1, Math.floor(s.vin / VREF * N + 1e-9)), done = s.step >= n, bits = "";
      for (i = 0; i < n; i++) bits += i < s.step ? (r.tr[i].keep ? "1" : "0") : "·";
      var lsb = VREF / N, last = s.step ? r.tr[s.step - 1] : null, msg;
      if (!last) msg = "The input has been sampled. Press <i>Next bit</i>: the first trial is half of V<sub>REF</sub>.";
      else if (!done || last.flip) msg = "Bit " + last.bit + ": the DAC tries " + V(last.t).toFixed(4) + " V. " + (last.flip ? "The comparator was made to answer wrongly: it " : "The input is " + (last.keep ? "at or above" : "below") + " it, so the SAR ") + (last.keep ? "keeps the bit." : "clears the bit.");
      else if (s.wrong) msg = "One wrong decision and the search looks in the wrong half from then on. The later bits can only move as close as that half allows: they cannot undo it.";
      else if (s.os && r.code !== ideal) msg = "The comparator's offset is added to the input at every comparison, so the whole search simply finds v<sub>in</sub> + V<sub>OS</sub>. That is an offset error, not distortion.";
      else msg = n + " comparisons picked one of " + N + " levels. The shaded band, which contains the answer, halved each time.";
      out.innerHTML = "<div class='readout'><span>bits <b>" + bits + "</b></span><span>LSB <b>" + P.si(lsb, "V") + "</b></span>" + (done ? "<span>code <b>" + r.code + "</b></span><span>ideal <b>" + ideal + "</b></span><span>v<sub>in</sub> − DAC <b>" + P.si(s.vin - V(r.code), "V") + "</b></span>" : "") + "</div><p class='simnote'>" + msg + "</p>";
    }
    function stop() { if (timer) clearInterval(timer); timer = null; }
    function go() { stop(); s.step = 0; render(); timer = setInterval(function () { s.step++; if (s.step >= s.n) stop(); render(); }, 450); }
    var chips = el("div", { class: "chips" }, [
      el("button", { type: "button", class: "chip", text: "Next bit", onclick: function () { stop(); s.step = s.step >= s.n ? 0 : s.step + 1; render(); } }),
      el("button", { type: "button", class: "chip", text: "Run", onclick: go }),
      el("button", { type: "button", class: "chip", text: "Reset", onclick: function () { stop(); s.step = 0; render(); } }),
      UI.seg([["ok", "correct decisions"], ["bad", "2nd decision wrong"]], "ok", function (v) { stop(); s.wrong = v === "bad"; s.step = s.n; render(); })
    ]);
    root.appendChild(chips); root.appendChild(cv);
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("vin", 0, 1.799, 0.001, s.vin, function (v) { return v.toFixed(3) + " V"; }, function (v) { s.vin = v; render(); }),
      UI.slider("bits", 4, 10, 1, s.n, String, function (v) { stop(); s.n = v; s.step = v; render(); }),
      UI.slider("comparator offset", -50, 50, 1, 0, function (v) { return v + " mV"; }, function (v) { s.os = v; render(); })
    ]));
    root.appendChild(out);
    s.step = s.n;
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="sar"]').forEach(init); });
})();
