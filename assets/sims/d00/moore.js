/* D00 · Moore's-law plotter. Transistor counts of well-known chips (approximate published
   figures) on a log scale, with a trend line whose doubling period you can adjust. */
(function () {
  "use strict";
  var el = UI.el;
  function short(v) { return Plot.si(v, "", 2).replace(" ", ""); }
  var CHIPS = [
    ["Intel 4004", 1971, 2.3e3], ["Intel 8086", 1978, 2.9e4], ["Intel 80386", 1985, 2.75e5],
    ["Intel 80486", 1989, 1.2e6], ["Pentium", 1993, 3.1e6], ["Pentium 4", 2000, 4.2e7],
    ["Core 2 Duo", 2006, 2.91e8], ["Apple M1", 2020, 1.6e10], ["NVIDIA H100", 2022, 8.0e10],
    ["NVIDIA B200 (2 dies)", 2024, 2.08e11]
  ];

  var LAB = [[8, -7, "left"], [7, 12, "left"], [-7, -9, "right"], [7, 12, "left"], [-7, -9, "right"],
    [7, 12, "left"], [-7, -9, "right"], [7, 12, "left"], [-8, 4, "right"], [-8, -10, "right"]];

  function init(root) {
    var T = 2.0;
    var cv = el("canvas", { style: "width:100%;height:320px" });
    var out = el("div", { class: "readout" });
    var sl = UI.slider("Doubling period", 1.0, 3.0, 0.1, T, function (v) { return v.toFixed(1) + " years"; }, function (v) { T = v; draw(); });

    function draw() {
      var g = Plot.setup(cv), c = g.c;
      var f = Plot.frame(c, { x: 62, y: 12, w: g.W - 80, h: g.H - 52 }, {
        xr: [1968, 2028], yr: [3, 12], xlabel: "year", ylabel: "transistors",
        xfmt: function (v) { return String(Math.round(v)); },
        yfmt: function (v) { return "1e" + Math.round(v); }, ny: 9, ylabelGap: 50
      });
      // trend through the 4004
      var y0 = Math.log10(CHIPS[0][2]), xs = [], ys = [];
      for (var yr = 1971; yr <= 2026; yr += 1) { xs.push(yr); ys.push(Math.min(12.2, y0 + (yr - 1971) / T * Math.log10(2))); }
      Plot.trace(c, f, xs, ys, Plot.css("--ink-3"), 2, [6, 5]);
      var err = 0;
      CHIPS.forEach(function (ch, i) {
        var ly = Math.log10(ch[2]);
        Plot.dot(c, f, ch[1], ly, Plot.css("--digital"), 4.5);
        var L = LAB[i]; // [dx, dy, align] chosen so neighbouring labels do not collide
        Plot.label(c, f.X(ch[1]) + L[0], f.Y(ly) + L[1], ch[0], Plot.css("--ink-2"), L[2]);
        err += Math.abs(ly - (y0 + (ch[1] - 1971) / T * Math.log10(2)));
      });
      var last = CHIPS[CHIPS.length - 1], growth = last[2] / CHIPS[0][2], yrs = last[1] - CHIPS[0][1];
      var fitT = yrs * Math.log10(2) / Math.log10(growth);
      out.innerHTML = "<span>4004 → B200: <b>" + short(growth) + "×</b> in " + yrs + " years</span>" +
        "<span>Average doubling period: <b>" + fitT.toFixed(2) + " years</b></span>" +
        "<span>Mean distance of the chips from your line: <b>" + (err / CHIPS.length).toFixed(2) + " decades</b></span>";
    }
    root.appendChild(el("div", { class: "simbar" }, [sl]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", html: "Approximate published transistor counts. Move the slider until the dashed line runs through the dots. Gordon Moore's 1975 revision, a doubling about every two years, held for decades. Recent gains come increasingly from bigger dies and multiple dies in one package (the B200 is two dies), not only from smaller transistors." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="moore"]').forEach(init);
  });
})();
