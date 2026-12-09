/* A14: static linearity of a DAC made of mismatched units. The top T bits are thermometer coded, the rest binary. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  function rng(seed) { var a = seed * 2654435761 >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function init(root) {
    var s = { n: 8, t: 0, sig: 2, seed: 4 };
    var mk = function (h, a) { return el("canvas", { class: "plotcanvas", style: "height:" + h + "px", role: "img", "aria-label": a }); };
    var cvD = mk(190, "DNL against code"), cvI = mk(210, "INL against code"), out = el("div");

    function compute() {
      var N = 1 << s.n, r = rng(s.seed), g = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); };
      // one error per physical unit, so moving the segmentation slider reuses the same chip
      var units = [], i, k; for (i = 0; i < N - 1; i++) units.push(1 + s.sig / 100 * g());
      var t = Math.min(s.t, s.n), B = s.n - t, pos = 0, bin = [], th = [], v;
      var take = function (m) { v = 0; for (var q = 0; q < m; q++) v += units[pos++]; return v; };
      for (k = 0; k < B; k++) bin.push(take(1 << k));
      for (k = 0; k < (1 << t) - 1; k++) th.push(take(1 << B));
      var lev = [];
      for (i = 0; i < N; i++) {
        v = 0;
        for (k = 0; k < B; k++) if (i >> k & 1) v += bin[k];
        for (k = 0; k < (i >> B); k++) v += th[k];
        lev.push(v);
      }
      var lsb = lev[N - 1] / (N - 1), dnl = [0], inl = [];
      for (i = 0; i < N; i++) { inl.push(lev[i] / lsb - i); if (i) dnl.push((lev[i] - lev[i - 1]) / lsb - 1); }
      return { N: N, B: B, t: t, dnl: dnl, inl: inl };
    }
    function draw(cv, d, ys, name, col, xl) {
      var g = P.setup(cv), m = 0.6; ys.forEach(function (y) { m = Math.max(m, Math.abs(y) * 1.15); });
      var f = P.frame(g.c, { x: 58, y: 10, w: g.W - 74, h: g.H - (xl ? 48 : 30) }, { xr: [0, d.N - 1], yr: [-m, m], ylabel: name + " (LSB)", ny: 4, xfmt: String, yfmt: function (v) { return v.toFixed(m < 1 ? 1 : m < 10 ? 1 : 0); }, xlabel: xl });
      if (m >= 1) { P.hline(g.c, f, -1, P.css("--warn")); }
      P.trace(g.c, f, ys.map(function (_, i) { return i; }), ys, col, 1.5);
    }
    function ext(a) { return a.reduce(function (p, y) { return Math.abs(y) > Math.abs(p) ? y : p; }, 0); }
    function render() {
      var d = compute(), md = ext(d.dnl), mi = ext(d.inl), mono = Math.min.apply(null, d.dnl) >= -1;
      draw(cvD, d, d.dnl, "DNL", P.css("--analog"));
      draw(cvI, d, d.inl, "INL", P.css("--digital"), "code");
      var sw = d.B + (1 << d.t) - 1, sd = s.sig / 100 * Math.sqrt(d.t === 0 ? d.N - 1 : d.t === s.n ? 1 : Math.pow(2, d.B + 1) - 1), si = s.sig / 100 * Math.sqrt(d.N) / 2;
      var f = function (v) { return (v > 0 ? "+" : "−") + Math.abs(v).toFixed(2) + " LSB"; };
      out.innerHTML = "<div class='readout'><span>worst DNL <b>" + f(md) + "</b> (σ at the worst step: " + sd.toFixed(2) + ")</span><span>worst INL <b>" + f(mi) + "</b> (σ at mid-scale: " + si.toFixed(2) + ")</span><span>switch controls <b>" + sw + "</b></span><span><b>" + (mono ? "monotonic" : "NOT monotonic") + "</b></span></div>" +
        "<p class='simnote'>" + (d.t === 0 ? "Binary: at mid-scale all the small weights switch off and the largest switches on. Their errors are unrelated, so the biggest step error is usually there." :
          d.t === s.n ? "Thermometer: each code adds one unit and removes none, so every DNL is one unit's error. INL is no better than before." :
          "Segmented: the binary part now spans only " + d.B + " bits, so the worst steps occur where it wraps, every " + (1 << d.B) + " codes.") + "</p>";
    }
    var sl = [
      UI.slider("bits", 4, 10, 1, s.n, String, function (v) { s.n = v; render(); }),
      UI.slider("thermometer MSBs", 0, 6, 1, s.t, String, function (v) { s.t = v; render(); }),
      UI.slider("unit mismatch σ", 0, 10, 0.1, s.sig, function (v) { return v.toFixed(1) + " %"; }, function (v) { s.sig = v; render(); })
    ];
    root.appendChild(el("div", { class: "chips" }, [el("button", { type: "button", class: "chip", text: "Another chip", onclick: function () { s.seed += 1; render(); } })]));
    root.appendChild(cvD); root.appendChild(cvI);
    root.appendChild(el("div", { class: "controls" }, sl)); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="dacinl"]').forEach(init); });
})();
