/* Product page · wafer map: gross dies per wafer and defect-limited yield.
   Dies sit on a grid; a die counts if all four corners are inside the usable radius
   (wafer radius minus the edge exclusion). Random point defects land on the wafer,
   either uniformly (Poisson) or in clusters with the same average density, and any die
   holding at least one defect fails. The sampled yield is compared with three models:
     Poisson  Y = exp(-A D0)
     Murphy   Y = ((1 - exp(-A D0)) / (A D0))^2
     Seeds    Y = 1 / (1 + A D0)
   and the gross count with the classic estimate  pi r^2 / S - pi d / sqrt(2 S). */
(function () {
  "use strict";
  var el = UI.el, P = Plot, EDGE = 3, SCRIBE = 0.1;

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function poisson(r, lam) {               // Knuth for small means, normal approximation above
    if (lam > 50) return Math.max(0, Math.round(lam + Math.sqrt(lam) * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())));
    var L = Math.exp(-lam), k = 0, p = 1;
    do { k++; p *= r(); } while (p > L);
    return k - 1;
  }

  function init(root) {
    var s = { d: 200, die: 5, d0: 0.5, mode: "rand", seed: 11 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:440px" });
    var out = el("div"), ctl = el("div", { class: "controls" });

    function render() {
      var r = rng(s.seed), R = s.d / 2, Ru = R - EDGE, pitch = s.die + SCRIBE;
      // grid: a die corner at the wafer centre (half-pitch offset keeps it symmetric)
      var n = Math.ceil(R / pitch) + 1, dies = {}, gross = 0;
      for (var i = -n; i < n; i++) for (var j = -n; j < n; j++) {
        var x0 = i * pitch, y0 = j * pitch, x1 = x0 + s.die, y1 = y0 + s.die;
        var ok = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].every(function (p) { return p[0] * p[0] + p[1] * p[1] <= Ru * Ru; });
        if (ok) { dies[i + "," + j] = 0; gross++; }
      }
      // defects over the whole wafer area
      var areaCm2 = Math.PI * R * R / 100, mean = s.d0 * areaCm2, defects = [];
      function inDisc() { var a, b; do { a = (2 * r() - 1) * R; b = (2 * r() - 1) * R; } while (a * a + b * b > R * R); return [a, b]; }
      if (s.mode === "rand") {
        var nd = poisson(r, mean);
        for (var k = 0; k < nd; k++) defects.push(inDisc());
      } else {                               // clusters of about 8 defects, 4 mm spread
        var nc = poisson(r, mean / 8);
        for (k = 0; k < nc; k++) {
          var c = inDisc(), m = 1 + poisson(r, 7);
          for (var q = 0; q < m; q++) {
            var u = 1 - r(), v = r(), rad = 4 * Math.sqrt(-2 * Math.log(u));
            var p = [c[0] + rad * Math.cos(2 * Math.PI * v), c[1] + rad * Math.sin(2 * Math.PI * v)];
            if (p[0] * p[0] + p[1] * p[1] <= R * R) defects.push(p);
          }
        }
      }
      defects.forEach(function (p) {
        var i = Math.floor(p[0] / pitch), j = Math.floor(p[1] / pitch);
        if (p[0] - i * pitch > s.die || p[1] - j * pitch > s.die) return;   // in the scribe lane
        var key = i + "," + j;
        if (key in dies) dies[key]++;
      });
      var good = 0; for (var key in dies) if (dies[key] === 0) good++;

      // draw
      var g = P.setup(cv), c2 = g.c, H = 430, size = Math.min(H - 10, g.W * 0.55), cx = 10 + size / 2, cy = 5 + size / 2, sc = size / s.d;
      c2.save();
      c2.fillStyle = P.css("--panel-2"); c2.beginPath(); c2.arc(cx, cy, R * sc, 0, 2 * Math.PI); c2.fill();
      c2.strokeStyle = P.css("--ink-3"); c2.lineWidth = 1.2; c2.stroke();
      c2.setLineDash([3, 3]); c2.beginPath(); c2.arc(cx, cy, Ru * sc, 0, 2 * Math.PI); c2.stroke(); c2.setLineDash([]);
      c2.fillStyle = P.css("--bg"); c2.beginPath(); c2.arc(cx, cy + R * sc, 4, 0, 2 * Math.PI); c2.fill();   // notch
      var okc = P.css("--ok"), bad = P.css("--warn");
      for (key in dies) {
        var ij = key.split(","), X = cx + (+ij[0]) * pitch * sc, Y = cy - (+ij[1] + 1) * pitch * sc + SCRIBE * sc;
        c2.fillStyle = dies[key] ? bad : okc; c2.globalAlpha = dies[key] ? 0.85 : 0.45;
        c2.fillRect(X, Y, Math.max(0.6, s.die * sc), Math.max(0.6, s.die * sc));
      }
      c2.globalAlpha = 1; c2.fillStyle = P.css("--ink");
      if (defects.length < 4000) defects.forEach(function (p) { c2.fillRect(cx + p[0] * sc - 0.8, cy - p[1] * sc - 0.8, 1.6, 1.6); });
      c2.restore();

      // yield-model plot on the right
      var L = cx + size / 2 + 60, w = g.W - L - 16;
      if (w > 160) {
        var AD = function (a) { return a * a / 100 * s.d0; };
        var xs = P.linspace(1, 20, 120);
        var f = P.frame(c2, { x: L, y: 20, w: w, h: 360 }, { xr: [1, 20], yr: [0, 1], xlabel: "die edge (mm)", ylabel: "yield", yfmt: function (v) { return (100 * v).toFixed(0) + "%"; } });
        P.trace(c2, f, xs, xs.map(function (a) { return Math.exp(-AD(a)); }), P.css("--digital"), 1.8);
        P.trace(c2, f, xs, xs.map(function (a) { var t = AD(a); return Math.pow((1 - Math.exp(-t)) / t, 2); }), P.css("--analog"), 1.8);
        P.trace(c2, f, xs, xs.map(function (a) { return 1 / (1 + AD(a)); }), P.css("--ok"), 1.8);
        P.dot(c2, f, s.die, gross ? good / gross : 0, P.css("--ink"), 5);
        P.label(c2, L + 8, 38, "Poisson", P.css("--digital")); P.label(c2, L + 8, 54, "Murphy", P.css("--analog"));
        P.label(c2, L + 8, 70, "Seeds", P.css("--ok")); P.label(c2, L + 8, 86, "● this wafer", P.css("--ink"));
      }

      var A = s.die * s.die / 100, t = A * s.d0, S = pitch * pitch, de = s.d - 2 * EDGE;
      var est = Math.PI * de * de / 4 / S - Math.PI * de / Math.sqrt(2 * S);
      out.innerHTML = "<div class='readout'>" +
        "<span>gross dies = <b>" + gross + "</b> (formula " + Math.max(0, Math.floor(est)) + ")</span>" +
        "<span>defects on the wafer = <b>" + defects.length + "</b></span>" +
        "<span>good dies = <b>" + good + "</b></span>" +
        "<span>yield on this wafer = <b>" + (gross ? (100 * good / gross).toFixed(1) : "–") + " %</b></span>" +
        "<span>A·D<sub>0</sub> = <b>" + t.toFixed(3) + "</b></span>" +
        "<span>Poisson <b>" + (100 * Math.exp(-t)).toFixed(1) + " %</b> · Murphy <b>" + (100 * Math.pow((1 - Math.exp(-t)) / t, 2)).toFixed(1) + " %</b> · Seeds <b>" + (100 / (1 + t)).toFixed(1) + " %</b></span></div>" +
        "<p class='simnote'>" + (s.mode === "rand"
          ? "Uniform defects: the yield follows the Poisson model. Switch to <b>clustered</b> with the same density: several defects now fall on the same die, so fewer dies die and the yield rises above Poisson, towards Murphy and Seeds."
          : "Clustered defects: the same number of defects kills fewer dies, because many land on dies that are already bad. Real fabs see clustering, which is why Murphy or negative-binomial models fit them better than Poisson.") + "</p>";
    }

    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([["150", "150 mm"], ["200", "200 mm"], ["300", "300 mm"]], "200", function (v) { s.d = +v; render(); }),
      UI.seg([["rand", "random defects"], ["clus", "clustered"]], "rand", function (v) { s.mode = v; render(); }),
      (function () { var b = el("button", { type: "button", class: "btn small", text: "New wafer" }); b.addEventListener("click", function () { s.seed = (s.seed * 1103515245 + 12345) >>> 0; render(); }); return b; })()
    ]));
    root.appendChild(cv);
    ctl.appendChild(UI.slider("die edge (mm, square die)", 1, 20, 0.5, s.die, function (v) { return v.toFixed(1); }, function (v) { s.die = v; render(); }));
    ctl.appendChild(P.logSlider("defect density D0 (/cm²)", 0.02, 5, s.d0, function (v) { return v.toFixed(2); }, function (v) { s.d0 = v; render(); }));
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="wafermap"]').forEach(init);
  });
})();
