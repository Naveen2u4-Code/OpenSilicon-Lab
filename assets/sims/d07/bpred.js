/* D07 · Branch prediction. One branch, a sequence of outcomes, five predictors:
   static not-taken, static taken, backward-taken/forward-not-taken, 1-bit history and
   the 2-bit saturating counter. Each prediction is shown against the real outcome,
   and the misprediction rate turns into CPI with the chosen penalty. */
(function () {
  "use strict";
  var el = UI.el;

  var PATTERNS = {
    loop: { name: "Inner loop, 8 iterations (backward branch)", backward: true, gen: function (n) { var o = []; while (o.length < n) { for (var i = 0; i < 7; i++) o.push(1); o.push(0); } return o.slice(0, n); } },
    loop3: { name: "Short loop, 3 iterations", backward: true, gen: function (n) { var o = []; while (o.length < n) { o.push(1, 1, 0); } return o.slice(0, n); } },
    alt: { name: "Alternating T N T N (forward if/else)", backward: false, gen: function (n) { var o = []; for (var i = 0; i < n; i++) o.push(i % 2 ? 0 : 1); return o; } },
    bias: { name: "Error check: almost never taken", backward: false, gen: function (n) { var o = [], s = 7; for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; o.push((s >> 16) % 20 === 0 ? 1 : 0); } return o; } },
    rand: { name: "Data-dependent, random 50 %", backward: false, gen: function (n) { var o = [], s = 2026; for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; o.push((s >> 16) & 1); } return o; } }
  };
  var PRED = [
    ["Always not taken", function () { return { p: function () { return 0; }, u: function () {} }; }],
    ["Always taken", function () { return { p: function () { return 1; }, u: function () {} }; }],
    ["BTFN (static)", function (back) { return { p: function () { return back ? 1 : 0; }, u: function () {} }; }],
    ["1-bit history", function () { var last = 0; return { p: function () { return last; }, u: function (t) { last = t; } }; }],
    ["2-bit counter", function () { var c = 1; return { p: function () { return c >= 2 ? 1 : 0; }, u: function (t) { c = t ? Math.min(3, c + 1) : Math.max(0, c - 1); } }; }]
  ];

  function init(root) {
    var pat = "loop", n = 40, pen = 2, bfreq = 0.2, sel = 4;
    var out = el("div");
    function render() {
      var P = PATTERNS[pat], seq = P.gen(n), res = PRED.map(function (pd) {
        var m = pd[1](P.backward), preds = [], miss = 0;
        seq.forEach(function (t) { var p = m.p(); preds.push(p); if (p !== t) miss++; m.u(t); });
        return { name: pd[0], preds: preds, miss: miss };
      });
      var r = res[sel];
      var strip = "<div class='bpstrip'><div><span class='bplab'>actual</span>" + seq.map(function (t) { return "<i class='bp" + (t ? "t" : "n") + "'>" + (t ? "T" : "N") + "</i>"; }).join("") + "</div>" +
        "<div><span class='bplab'>" + r.name + "</span>" + r.preds.map(function (p, i) { return "<i class='bp" + (p ? "t" : "n") + (p !== seq[i] ? " bpmiss" : "") + "'>" + (p ? "T" : "N") + "</i>"; }).join("") + "</div></div>";
      var table = "<table class='tt'><tr><th>predictor</th><th>mispredictions</th><th>accuracy</th><th>CPI</th></tr>" + res.map(function (x, i) {
        var mr = x.miss / n, cpi = 1 + bfreq * mr * pen;
        return "<tr" + (i === sel ? " class='cur'" : "") + "><td>" + x.name + "</td><td>" + x.miss + " / " + n + "</td><td>" + (100 * (1 - mr)).toFixed(1) + " %</td><td>" + cpi.toFixed(3) + "</td></tr>";
      }).join("") + "</table>";
      out.innerHTML = strip + "<div class='table-scroll'>" + table + "</div><p class='simnote'>CPI = 1 + (branch fraction " + bfreq.toFixed(2) + ") × (misprediction rate) × (penalty " + pen + " cycles). Red cells are mispredictions. " +
        (pat === "loop" ? "On a loop the 1-bit predictor misses twice per loop exit (at the exit and again on re-entry); the 2-bit counter's hysteresis misses only once." :
         pat === "rand" ? "On random data no predictor does reliably better than chance: the cure is to remove the branch (a conditional move or arithmetic), not a better predictor." : "") + "</p>";
    }
    var seg = UI.seg(Object.keys(PATTERNS).map(function (k) { return [k, PATTERNS[k].name]; }), pat, function (v) { pat = v; render(); });
    var segP = UI.seg(PRED.map(function (p, i) { return [i, p[0]]; }), sel, function (v) { sel = v; render(); });
    var ctl = el("div", { class: "controls" }, [
      UI.slider("branches", 8, 80, 1, n, function (v) { return v; }, function (v) { n = v; render(); }),
      UI.slider("misprediction penalty", 1, 20, 1, pen, function (v) { return v + " cycles"; }, function (v) { pen = v; render(); }),
      UI.slider("branch fraction", 0.05, 0.3, 0.01, bfreq, function (v) { return Math.round(v * 100) + " %"; }, function (v) { bfreq = v; render(); })
    ]);
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(el("div", { class: "simbar" }, [segP]));
    root.appendChild(ctl);
    root.appendChild(out);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="bpred"]').forEach(init);
  });
})();
