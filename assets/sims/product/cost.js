/* Product page · cost of one packaged, tested chip.
   gross dies  G = pi r'^2 / S - pi d' / sqrt(2 S)   (d' = d - 2 x 3 mm edge, S = die + 0.1 mm scribe, squared)
   die yield   Y = ((1 - exp(-A D0)) / (A D0))^2      (Murphy)
   die cost    = wafer cost / (G Y)
   wafer sort  = sort time x tester rate / Y           (every die is probed; good ones pay for all)
   after assembly (yield Ya) and final test (yield Yf):
     unit = ((die + sort + package) / Ya + final test) / Yf + NRE / volume */
(function () {
  "use strict";
  var el = UI.el, P = Plot, RATE = 0.03;

  function model(s, N) {
    var de = s.d - 6, S = Math.pow(s.die + 0.1, 2);
    var G = Math.max(1, Math.floor(Math.PI * de * de / 4 / S - Math.PI * de / Math.sqrt(2 * S)));
    var t = s.die * s.die / 100 * s.d0, Y = Math.pow((1 - Math.exp(-t)) / t, 2);
    var die = s.wc / (G * Y), sort = s.ts * RATE / Y;
    var c2 = (die + sort + s.pk) / s.ya, c3 = (c2 + 2 * s.ts * RATE) / s.yf;
    return { G: G, Y: Y, die: die, sort: sort, pk: s.pk, ft: 2 * s.ts * RATE, loss: c3 - die - sort - s.pk - 2 * s.ts * RATE, made: c3, nre: s.nre / N, unit: c3 + s.nre / N };
  }

  function init(root) {
    var s = { d: 200, wc: 2000, die: 5, d0: 0.5, ts: 0.5, pk: 0.2, ya: 0.99, yf: 0.98, nre: 1.5e6, n: 1e6 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div"), ctl = el("div", { class: "controls" });

    function render() {
      var m = model(s, s.n);
      var g = P.setup(cv), c = g.c, L = 70, w = g.W - L - 16;
      var ns = P.logspace(1e3, 1e8, 200), tot = ns.map(function (N) { return model(s, N).unit; });
      var ymin = Math.max(0.01, m.made / 3), ymax = Math.max.apply(null, tot) * 1.3;
      var lg = function (v) { return Math.log10(v); };
      var f = P.frame(c, { x: L, y: 12, w: w, h: 250 }, {
        xr: [1e3, 1e8], xlog: true, yr: [lg(ymin), lg(ymax)], xlabel: "volume (units)", ylabel: "cost per unit ($)",
        yfmt: function (v) { var x = Math.pow(10, v); return "$" + (x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2)); },
        yticks: P.ticks(Math.ceil(lg(ymin)), Math.floor(lg(ymax)), 6).filter(function (v) { return v === Math.round(v); })
      });
      P.trace(c, f, ns, tot.map(lg), P.css("--analog"), 2.6);
      P.trace(c, f, ns, ns.map(function () { return lg(m.made); }), P.css("--ok"), 1.6, [6, 4]);
      P.trace(c, f, ns, ns.map(function (N) { return lg(s.nre / N); }), P.css("--warn"), 1.6, [6, 4]);
      var nCross = s.nre / m.made;
      if (nCross > 1e3 && nCross < 1e8) P.vline(c, f, nCross, P.css("--ink-3"));
      P.dot(c, f, s.n, lg(m.unit), P.css("--ink"), 5);
      P.label(c, L + w - 8, 28, "total per unit", P.css("--analog"), "right");
      P.label(c, L + w - 8, 44, "making one chip (die, test, package, yield)", P.css("--ok"), "right");
      P.label(c, L + w - 8, 60, "NRE ÷ volume", P.css("--warn"), "right");

      var row = function (k, v) { return "<tr><td>" + k + "</td><td style='text-align:right'>$" + v.toFixed(3) + "</td><td style='text-align:right'>" + (100 * v / m.unit).toFixed(1) + " %</td></tr>"; };
      out.innerHTML = "<div class='readout'>" +
        "<span>gross dies = <b>" + m.G + "</b></span><span>die yield (Murphy) = <b>" + (100 * m.Y).toFixed(1) + " %</b></span>" +
        "<span>good dies per wafer = <b>" + Math.round(m.G * m.Y) + "</b></span>" +
        "<span>cost per unit = <b>$" + m.unit.toFixed(2) + "</b></span>" +
        "<span>price at 50 % gross margin = <b>$" + (m.unit / 0.5).toFixed(2) + "</b></span>" +
        "<span>NRE equals the making cost at <b>" + P.si(nCross, "").trim() + " units</b></span></div>" +
        "<div class='table-scroll'><table><tr><th>Where the money goes</th><th>per unit</th><th>share</th></tr>" +
        row("silicon (wafer ÷ good dies)", m.die) + row("wafer sort", m.sort) + row("package and assembly", m.pk) +
        row("final test", m.ft) + row("parts lost in assembly and final test", m.loss) + row("NRE share (masks, design)", m.nre) + "</table></div>";
    }

    var add = function (x) { ctl.appendChild(x); };
    root.appendChild(el("div", { class: "simbar" }, [UI.seg([["150", "150 mm"], ["200", "200 mm"], ["300", "300 mm"]], "200", function (v) { s.d = +v; render(); })]));
    root.appendChild(cv);
    add(P.logSlider("processed wafer cost ($)", 300, 20000, s.wc, function (v) { return "$" + v.toFixed(0); }, function (v) { s.wc = v; render(); }));
    add(UI.slider("die edge (mm)", 1, 20, 0.5, s.die, function (v) { return v.toFixed(1); }, function (v) { s.die = v; render(); }));
    add(P.logSlider("defect density D0 (/cm²)", 0.02, 5, s.d0, function (v) { return v.toFixed(2); }, function (v) { s.d0 = v; render(); }));
    add(P.logSlider("sort time (s), final test 2×", 0.05, 20, s.ts, function (v) { return v.toFixed(2); }, function (v) { s.ts = v; render(); }));
    add(P.logSlider("package + assembly ($)", 0.02, 50, s.pk, function (v) { return "$" + v.toFixed(2); }, function (v) { s.pk = v; render(); }));
    add(P.logSlider("NRE: masks + design ($)", 1e4, 1e8, s.nre, function (v) { return "$" + P.si(v, "").trim(); }, function (v) { s.nre = v; render(); }));
    add(P.logSlider("volume (units)", 1e3, 1e8, s.n, function (v) { return P.si(v, "").trim(); }, function (v) { s.n = v; render(); }));
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="chipcost"]').forEach(init);
  });
})();
