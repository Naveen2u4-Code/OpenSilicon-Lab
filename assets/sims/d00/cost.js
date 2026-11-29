/* D00 · ASIC vs FPGA cost crossover. Total cost = one-time engineering cost (NRE) + volume x
   unit cost. An ASIC has a large NRE and a small unit cost; an FPGA has almost no NRE and a
   large unit cost. The numbers are illustrative defaults for you to change. */
(function () {
  "use strict";
  var el = UI.el;
  function short(v) { return Plot.si(v, "", 2).replace(" ", ""); }
  function money(v) { return "$" + short(v).replace("G", "B"); }

  function init(root) {
    var nre = 2e6, ua = 3, uf = 40, fnre = 5e4;
    var cv = el("canvas", { style: "width:100%;height:300px" });
    var out = el("div", { class: "readout" });
    var s1 = Plot.logSlider("ASIC NRE (masks, tools, team)", 1e5, 5e7, nre, money, function (v) { nre = v; draw(); });
    var s2 = UI.slider("ASIC unit cost", 1, 50, 1, ua, function (v) { return "$" + v; }, function (v) { ua = v; draw(); });
    var s3 = UI.slider("FPGA unit cost", 5, 500, 5, uf, function (v) { return "$" + v; }, function (v) { uf = v; draw(); });

    function draw() {
      var g = Plot.setup(cv), c = g.c;
      var N = Plot.logspace(1e2, 1e7, 120);
      var A = N.map(function (n) { return Math.log10(nre + n * ua); });
      var F = N.map(function (n) { return Math.log10(fnre + n * uf); });
      var lo = Math.floor(Math.min(A[0], F[0])), hi = Math.ceil(Math.max(A[A.length - 1], F[F.length - 1]));
      var f = Plot.frame(c, { x: 62, y: 12, w: g.W - 80, h: g.H - 52 }, {
        xr: [1e2, 1e7], xlog: true, yr: [lo, hi], xlabel: "units shipped", ylabel: "total cost",
        yfmt: function (v) { return money(Math.pow(10, v)); }, ylabelGap: 52
      });
      Plot.trace(c, f, N, A, Plot.css("--digital"), 2.5);
      Plot.trace(c, f, N, F, Plot.css("--analog"), 2.5);
      Plot.label(c, f.X(150), f.Y(A[3]) - 8, "ASIC", Plot.css("--digital"), "left");
      Plot.label(c, f.X(150), f.Y(F[3]) + 14, "FPGA", Plot.css("--analog"), "left");
      var cross = uf > ua ? (nre - fnre) / (uf - ua) : Infinity;
      if (cross > 1e2 && cross < 1e7) {
        Plot.vline(c, f, cross, Plot.css("--warn"), [4, 4]);
        Plot.label(c, f.X(cross) + 6, f.r.y + 14, "break-even", Plot.css("--warn"), "left");
      }
      out.innerHTML = "<span>Break-even volume: <b>" + (isFinite(cross) && cross > 0 ? short(Math.round(cross)) + " units" : "never") + "</b></span>" +
        "<span>At 10k units: ASIC <b>" + money(nre + 1e4 * ua) + "</b>, FPGA <b>" + money(fnre + 1e4 * uf) + "</b></span>" +
        "<span>At 1M units: ASIC <b>" + money(nre + 1e6 * ua) + "</b>, FPGA <b>" + money(fnre + 1e6 * uf) + "</b></span>";
    }
    root.appendChild(el("div", { class: "simbar" }, [s1, s2, s3]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", html: "Illustrative numbers. FPGA projects are given a $50k NRE for boards and engineering. Below break-even, an FPGA is cheaper and you can change the design after shipping. Above it, the ASIC wins, and it is also faster and lower power. Advanced-node mask sets cost far more than the default here, which pushes the break-even volume up." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="cost"]').forEach(init);
  });
})();
