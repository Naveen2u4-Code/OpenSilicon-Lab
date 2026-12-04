/* RF · microstrip line calculator (quasi-static Hammerstad–Wheeler formulas, zero strip thickness).
     W/h ≤ 1:  εeff = (εr+1)/2 + (εr−1)/2·[(1 + 12h/W)^−½ + 0.04(1 − W/h)²],  Z0 = 60/√εeff · ln(8h/W + W/4h)
     W/h ≥ 1:  εeff = (εr+1)/2 + (εr−1)/2·(1 + 12h/W)^−½,                     Z0 = 120π / (√εeff·[W/h + 1.393 + 0.667·ln(W/h + 1.444)])
   Guided wavelength λg = c / (f·√εeff). */
(function () {
  "use strict";
  var C = 299792458;
  function line(W, h, er) {
    var u = W / h, ee, z;
    if (u <= 1) {
      ee = (er + 1) / 2 + (er - 1) / 2 * (Math.pow(1 + 12 / u, -0.5) + 0.04 * (1 - u) * (1 - u));
      z = 60 / Math.sqrt(ee) * Math.log(8 / u + u / 4);
    } else {
      ee = (er + 1) / 2 + (er - 1) / 2 * Math.pow(1 + 12 / u, -0.5);
      z = 120 * Math.PI / (Math.sqrt(ee) * (u + 1.393 + 0.667 * Math.log(u + 1.444)));
    }
    return { z: z, ee: ee };
  }
  function widthFor(z0, h, er) { // Z0 falls as W grows: bisect on log W
    var a = Math.log(0.001 * h), b = Math.log(100 * h);
    for (var i = 0; i < 60; i++) { var m = (a + b) / 2; if (line(Math.exp(m), h, er).z > z0) a = m; else b = m; }
    return Math.exp((a + b) / 2);
  }
  var BOARDS = { fr4: [4.4, 1.6, "FR-4, 1.6 mm"], fr4t: [4.4, 0.2, "FR-4 4-layer, 0.2 mm prepreg"], ro: [3.66, 0.508, "Rogers RO4350B, 0.508 mm"], al: [9.8, 0.635, "Alumina, 0.635 mm"] };

  function init(root) {
    var el = UI.el, er = 4.4, h = 1.6, W = 3.0, f = 2.4e9;
    var cv = el("canvas", { style: "width:100%;height:280px" });
    var out = el("div", { class: "readout" });
    var s1 = UI.slider("εr", 2.2, 10.2, 0.02, er, function (v) { return v.toFixed(2); }, function (v) { er = v; draw(); });
    var s2 = UI.slider("Height h", 0.1, 3.2, 0.002, h, function (v) { return v.toFixed(3) + " mm"; }, function (v) { h = v; draw(); });
    var s3 = Plot.logSlider("Width W", 0.05, 10, W, function (v) { return v.toFixed(3) + " mm"; }, function (v) { W = v; draw(); });
    var s4 = Plot.logSlider("Frequency", 100e6, 20e9, f, function (v) { return Plot.si(v, "Hz"); }, function (v) { f = v; draw(); });
    var board = UI.seg(Object.keys(BOARDS).map(function (k) { return [k, BOARDS[k][2]]; }), "fr4", function (k) {
      er = BOARDS[k][0]; h = BOARDS[k][1]; W = widthFor(50, h, er);
      s1.input.value = er; s1.refresh(); s2.input.value = h; s2.refresh(); s3.setValue(W);
      draw();
    });

    function draw() {
      var g = Plot.setup(cv), c = g.c, Ws = Plot.logspace(0.05, 10, 200);
      var Z = Ws.map(function (w) { return line(w, h, er).z; });
      var fr = Plot.frame(c, { x: 52, y: 12, w: g.W - 68, h: g.H - 52 }, {
        xr: [0.05, 10], xlog: true, yr: [0, 200], xlabel: "strip width W (mm)", ylabel: "Z0 (Ω)",
        xfmt: function (v) { return String(v); }, yfmt: function (v) { return v.toFixed(0); }
      });
      Plot.hline(c, fr, 50, Plot.css("--ok"), [5, 4]);
      Plot.label(c, fr.r.x + fr.r.w - 6, fr.Y(50) - 6, "50 Ω", Plot.css("--ok"), "right");
      Plot.trace(c, fr, Ws, Z, Plot.css("--rf"), 2.5);
      var L = line(W, h, er), w50 = widthFor(50, h, er), lg = C / (f * Math.sqrt(L.ee));
      Plot.vline(c, fr, w50, Plot.css("--ok"), [2, 3]);
      Plot.dot(c, fr, W, Math.min(L.z, 200), Plot.css("--analog"), 5);
      out.innerHTML =
        "<span>W/h <b>" + (W / h).toFixed(2) + "</b></span>" +
        "<span>εeff <b>" + L.ee.toFixed(2) + "</b></span>" +
        "<span>Z0 <b>" + L.z.toFixed(1) + " Ω</b></span>" +
        "<span>W for 50 Ω <b>" + w50.toFixed(3) + " mm</b></span>" +
        "<span>λg at " + Plot.si(f, "Hz") + " <b>" + (lg * 1000).toFixed(1) + " mm</b></span>" +
        "<span>λg/4 (quarter-wave) <b>" + (lg * 250).toFixed(1) + " mm</b></span>" +
        "<span>a 10 mm trace is <b>" + (360 * 0.01 / lg).toFixed(0) + "°</b> long</span>";
    }
    root.appendChild(el("div", { class: "simbar" }, [el("span", { class: "muted", text: "Board:" }), board]));
    root.appendChild(el("div", { class: "simbar" }, [s1, s2, s3, s4]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", html: "Quasi-static formulas with zero copper thickness and no dispersion: within a few per cent of a field solver up to several GHz, which is enough for a first layout. On a 1.6 mm two-layer FR-4 board a 50 Ω line is about 3 mm wide, wider than most component pads; on a 4-layer board with the ground plane 0.2 mm below, it is under 0.4 mm. That is why RF boards put a ground layer directly under the top layer. When a trace is longer than about λ/10 (36°), treat it as a transmission line, not a wire." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-microstrip"]').forEach(init);
  });
})();
