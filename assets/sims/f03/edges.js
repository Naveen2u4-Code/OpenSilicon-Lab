/* F03 · Which clock edges does the analyser compare? Multicycle paths, and pairs of different clocks. */
(function () {
  "use strict";
  var el = UI.el;
  function relation(pl, pc, n) {               // the tightest launch -> capture distance over many periods (times in units of 0.5 ns)
    var best = null;
    for (var i = 0; i < n; i++) {
      var t = i * pl, k = Math.floor(t / pc) + 1, d = k * pc - t;
      if (!best || d < best.d) best = { d: d, t: t, c: k * pc };
    }
    return best;
  }
  function init(root) {
    var v = { pl: 20, pc: 20, ms: 1, mh: 0 }, out = el("div");
    function render() {
      var r = relation(v.pl * 2, v.pc * 2, 400); r = { d: r.d / 2, t: r.t / 2, c: r.c / 2 };
      var cap = r.c + (v.ms - 1) * v.pc, hold = r.c - v.pc + (v.ms - 1 - v.mh) * v.pc, req = cap - r.t, hreq = hold - r.t;
      var from = Math.min(r.t, hold, r.c - v.pc) - Math.max(v.pl, v.pc) * 0.6, to = Math.max(cap, r.t + v.pl) + Math.max(v.pl, v.pc) * 0.8;
      from = Math.max(from, -0.6 * v.pc);
      var W = 900, X0 = 80, sx = (W - X0 - 10) / (to - from);
      function X(t) { return X0 + (t - from) * sx; }
      function clock(y, p, lab) {
        var d = "", n = Math.floor(from / p);
        for (; n * p < to; n++) {
          var a = Math.max(from, n * p), b = Math.max(from, n * p + p / 2), c = Math.min(to, (n + 1) * p);
          if (b > from) d += (d ? "L" : "M") + X(a) + " " + y + " H" + X(Math.min(b, to)); else d += "M" + X0 + " " + (y + 26);
          if (b < to) d += " V" + (y + 26) + " H" + X(c) + (c < to ? " V" + y + " " : "");
        }
        return '<path class="w" d="' + d + '"/><text x="4" y="' + (y + 18) + '">' + lab + "</text>";
      }
      function arrow(t, cls, txt, yt) {
        var x1 = X(r.t), x2 = X(t);
        return '<line x1="' + x1 + '" y1="16" x2="' + x2 + '" y2="100" class="' + cls + '"/><circle cx="' + x2 + '" cy="100" r="5" class="' + cls + '"/><text x="' + x2 + '" y="' + yt + '" class="m">' + txt + "</text>";
      }
      var odd = v.pl !== v.pc && r.d < Math.min(v.pl, v.pc);
      out.innerHTML = '<svg class="slk" viewBox="0 0 ' + W + ' 172" width="100%" role="img" aria-label="Launch and capture clock edges">' + clock(16, v.pl, "launch") + clock(100, v.pc, "capture") +
        arrow(hold, "hd", "hold check", 160) + arrow(cap, "st", "setup check", 146) + '<circle cx="' + X(r.t) + '" cy="16" r="5" class="st"/></svg>' +
        '<div class="readout"><span>setup requirement <b>' + req.toFixed(1) + " ns</b>: the data may take at most this</span><span>hold requirement <b>" + hreq.toFixed(1) + " ns</b>: it must take at least this</span></div>" +
        '<div class="verdict ' + (hreq > 0.01 || odd ? "bad" : "ok") + '">' + (hreq > 0.01 ? "<b>The hold check has moved.</b> The data would have to be at least " + hreq.toFixed(1) + " ns slow, which no tool can arrange. With <code>-setup " + v.ms + "</code>, also write <code>-hold " + (v.ms - 1) + "</code>." :
          odd ? "The edges of these clocks drift past each other, and the analyser takes the worst case it finds: only <b>" + r.d.toFixed(1) + " ns</b>. If the clocks really come from one source, the path must be that fast. If they come from two, the number means nothing: it is a clock-domain crossing." :
          v.ms > 1 ? "The data has " + v.ms + " clocks, and the hold check is back at the launch edge. Make sure that the hardware really waits: the capturing register needs an enable." : "One clock from launch to capture: the ordinary case.") + "</div>" +
        '<pre class="mini">' + (v.ms > 1 ? "set_multicycle_path " + v.ms + " -setup -from ... -to ...\n" + (v.mh ? "set_multicycle_path " + v.mh + " -hold  -from ... -to ..." : "# no -hold") : "# no exception") + "</pre>";
    }
    function sl(key, lab, a, b, st, unit) { return UI.slider(lab, a, b, st, v[key], function (x) { return x + unit; }, function (x) { v[key] = x; render(); }); }
    root.appendChild(out);
    root.appendChild(el("div", { class: "controls" }, [sl("ms", "multicycle -setup", 1, 4, 1, ""), sl("mh", "multicycle -hold", 0, 3, 1, ""), sl("pl", "launch period", 5, 40, 0.5, " ns"), sl("pc", "capture period", 5, 40, 0.5, " ns")]));
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="edges"]').forEach(init); });
})();
