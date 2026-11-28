/* D02 · MOSFET operation: animated NMOS cross-section + live I-V curves. */
(function () {
  "use strict";
  var el = UI.el, css = Wave.css;

  function setup(canvas) {
    var dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.font = "12px " + css("--mono");
    return { c: c, W: W, H: H };
  }
  function fmtI(i) {
    var a = Math.abs(i);
    if (a >= 1e-3) return (i * 1e3).toFixed(2) + " mA";
    if (a >= 1e-6) return (i * 1e6).toFixed(1) + " µA";
    if (a >= 1e-9) return (i * 1e9).toFixed(1) + " nA";
    return (i * 1e12).toFixed(1) + " pA";
  }

  function init(root) {
    var p = { vgs: 1.2, vds: 1.0, W: 1, L: 0.15, vt: 0.45 }, view = "out";
    var xs = el("canvas", { class: "plotcanvas", style: "height:280px" });
    var iv = el("canvas", { class: "plotcanvas", style: "height:280px" });
    var read = el("div", { class: "readout" });
    var parts = [];
    for (var i = 0; i < 46; i++) parts.push({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.8 });

    function dev() { return MOS.device("n", p.W, p.L, { vt: p.vt }); }
    function cur(vgs, vds) { return MOS.ids(vgs, vds, dev()); }

    /* ---------- cross-section ---------- */
    var last = 0;
    function drawXS(ts) {
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      var g = setup(xs), c = g.c, W = g.W, H = g.H;
      var vov = p.vgs - p.vt, id = cur(p.vgs, p.vds), sat = vov > 0 && p.vds >= vov;
      var surf = 120, sx0 = W * 0.1, sx1 = W * 0.33, dx0 = W * 0.67, dx1 = W * 0.9;
      var chX0 = sx1, chX1 = dx0, chL = chX1 - chX0;
      // substrate
      c.fillStyle = "rgba(196,160,110,0.35)"; c.fillRect(10, surf, W - 20, H - surf - 26);
      c.fillStyle = css("--ink-2"); c.textAlign = "left"; c.fillText("p-substrate (body)", 18, H - 34);
      // depletion region (grows near the drain with Vds)
      c.fillStyle = "rgba(160,160,160,0.25)";
      c.beginPath(); c.moveTo(sx0 - 6, surf);
      c.lineTo(sx0 - 6, surf + 48); c.lineTo(sx1 + 6, surf + 48);
      c.lineTo(chX0, surf + 22); c.lineTo(chX1, surf + 22 + p.vds * 10);
      c.lineTo(dx0 - 8 - p.vds * 6, surf + 48 + p.vds * 14); c.lineTo(dx1 + 8 + p.vds * 6, surf + 48 + p.vds * 14);
      c.lineTo(dx1 + 8 + p.vds * 6, surf); c.closePath(); c.fill();
      // n+ regions
      c.fillStyle = "rgba(47,111,228,0.55)";
      roundRect(c, sx0, surf, sx1 - sx0, 40, 10); roundRect(c, dx0, surf, dx1 - dx0, 40, 10);
      c.fillStyle = "#fff"; c.textAlign = "center";
      c.fillText("n+", (sx0 + sx1) / 2, surf + 22); c.fillText("n+", (dx0 + dx1) / 2, surf + 22);
      // oxide and gate
      c.fillStyle = "rgba(255,200,80,0.7)"; c.fillRect(chX0 - 4, surf - 7, chL + 8, 7);
      c.fillStyle = css("--ink-2"); c.fillRect(chX0 - 4, surf - 40, chL + 8, 33);
      c.fillStyle = css("--panel"); c.fillText("poly gate", W / 2, surf - 22);
      // channel (inversion layer)
      var pinch = sat ? chX1 - chL * Math.min(0.28, 0.12 + 0.18 * (p.vds - vov)) : chX1;
      if (vov > 0) {
        var t0 = Math.min(18, 4 + vov * 12), t1 = sat ? 0 : Math.max(1, (vov - p.vds) / vov * t0);
        c.fillStyle = "rgba(47,111,228,0.85)"; c.beginPath(); c.moveTo(chX0, surf);
        for (var k = 0; k <= 30; k++) {
          var f = k / 30, x = chX0 + f * (pinch - chX0);
          var th = sat ? t0 * Math.sqrt(1 - f) : t0 + (t1 - t0) * f;
          c.lineTo(x, surf + th);
        }
        c.lineTo(pinch, surf); c.closePath(); c.fill();
        if (sat) {
          c.fillStyle = css("--warn"); c.textAlign = "center"; c.fillText("pinch-off", pinch, surf + 36);
        }
      } else {
        c.fillStyle = css("--ink-3"); c.textAlign = "center"; c.fillText("no channel (Vgs < Vt)", W / 2, surf + 34);
      }
      // electrons
      var speed = vov > 0 ? 0.2 + 2.2 * Math.min(1, id / 2e-3) : 0.02;
      var shown = vov > 0 ? Math.min(parts.length, 14 + Math.floor(vov * 22)) : 3;
      c.fillStyle = "#1a3fa0";
      for (var q = 0; q < shown; q++) {
        var e = parts[q];
        e.x += dt * speed * e.v * (e.x > (pinch - chX0) / chL ? 2.5 : 1);
        if (e.x > 1) { e.x = 0; e.y = Math.random(); }
        var ex = chX0 + e.x * chL;
        var ey = surf + 2 + e.y * (vov > 0 ? Math.max(3, Math.min(16, 3 + vov * 9)) : 4) * (e.x * chL + chX0 > pinch ? 0.4 : 1);
        c.beginPath(); c.arc(ex, ey, 2.4, 0, 2 * Math.PI); c.fill();
      }
      // terminals
      c.strokeStyle = css("--ink"); c.lineWidth = 2; c.fillStyle = css("--ink"); c.textAlign = "center";
      [["S  0 V", (sx0 + sx1) / 2, surf], ["G  " + p.vgs.toFixed(2) + " V", W / 2, surf - 40], ["D  " + p.vds.toFixed(2) + " V", (dx0 + dx1) / 2, surf]].forEach(function (t) {
        c.beginPath(); c.moveTo(t[1], t[2]); c.lineTo(t[1], 26); c.stroke(); c.fillText(t[0], t[1], 16);
      });
      c.lineWidth = 1;
      c.textAlign = "right"; c.fillStyle = css("--ink-2"); c.fillText("electrons → ", W - 14, H - 10);
    }
    function roundRect(c, x, y, w, h, r) {
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r); c.closePath(); c.fill();
    }

    /* ---------- I-V plot ---------- */
    function drawIV() {
      var g = setup(iv), c = g.c, W = g.W, H = g.H, L = 58, R = 12, T = 14, B = 34;
      var pw = W - L - R, ph = H - T - B, ink = css("--ink-2"), line = css("--line");
      var acc = css("--digital"), ana = css("--analog");
      if (view === "out") {
        var imax = cur(1.8, 1.8) * 1.08;
        var X = function (v) { return L + v / 1.8 * pw; }, Y = function (i) { return T + ph - i / imax * ph; };
        axes(c, L, T, pw, ph, ink, line, [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8], function (v) { return X(v); }, "Vds (V)");
        for (var j = 0; j <= 4; j++) { var iv0 = imax * j / 4; c.fillStyle = ink; c.textAlign = "right"; c.fillText(fmtI(iv0).replace(" ", ""), L - 6, Y(iv0) + 4); }
        // Vdsat locus
        c.strokeStyle = ink; c.setLineDash([4, 4]); c.beginPath();
        for (var vg = p.vt; vg <= 1.8; vg += 0.02) { var vd = vg - p.vt, y = Y(cur(vg, vd)); if (vg === p.vt) c.moveTo(X(vd), y); else c.lineTo(X(vd), y); }
        c.stroke(); c.setLineDash([]);
        [0.6, 0.9, 1.2, 1.5, 1.8].forEach(function (vg) { curve(vg, line, 1.2); c.fillStyle = ink; c.textAlign = "left"; c.fillText(vg.toFixed(1), X(1.8) - 26, Y(cur(vg, 1.8)) - 4); });
        curve(p.vgs, acc, 2.6);
        function curve(vg, col, w) {
          c.strokeStyle = col; c.lineWidth = w; c.beginPath();
          for (var v = 0; v <= 1.8001; v += 0.02) { var yy = Y(cur(vg, v)); if (v === 0) c.moveTo(X(v), yy); else c.lineTo(X(v), yy); }
          c.stroke(); c.lineWidth = 1;
        }
        c.fillStyle = ana; c.beginPath(); c.arc(X(p.vds), Y(cur(p.vgs, p.vds)), 6, 0, 2 * Math.PI); c.fill();
        c.fillStyle = ink; c.textAlign = "left"; c.fillText("linear", X(0.05), T + 12); c.fillText("saturation", X(1.25), T + 12);
        c.fillText("Vgs:", X(1.8) - 60, T + 12);
      } else {
        var lo = -12, hi = -2;
        var X2 = function (v) { return L + v / 1.8 * pw; };
        var Y2 = function (i) { var l = Math.log10(Math.max(i, 1e-13)); return T + ph - (l - lo) / (hi - lo) * ph; };
        axes(c, L, T, pw, ph, ink, line, [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8], X2, "Vgs (V)");
        for (var e = lo; e <= hi; e += 2) { c.fillStyle = ink; c.textAlign = "right"; c.fillText("1e" + e, L - 6, Y2(Math.pow(10, e)) + 4); c.strokeStyle = line; c.beginPath(); c.moveTo(L, Y2(Math.pow(10, e))); c.lineTo(L + pw, Y2(Math.pow(10, e))); c.stroke(); }
        c.strokeStyle = acc; c.lineWidth = 2.6; c.beginPath();
        for (var v = 0; v <= 1.8001; v += 0.01) { var yy = Y2(cur(v, p.vds)); if (v === 0) c.moveTo(X2(v), yy); else c.lineTo(X2(v), yy); }
        c.stroke(); c.lineWidth = 1;
        c.strokeStyle = css("--ok"); c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X2(p.vt), T); c.lineTo(X2(p.vt), T + ph); c.stroke(); c.setLineDash([]);
        c.fillStyle = css("--ok"); c.textAlign = "left"; c.fillText("Vt", X2(p.vt) + 4, T + 12);
        c.fillStyle = ana; c.beginPath(); c.arc(X2(p.vgs), Y2(cur(p.vgs, p.vds)), 6, 0, 2 * Math.PI); c.fill();
        var ss = 1000 * MOS.DEFAULTS.n.nsub * MOS.VT300 * Math.LN10;
        c.fillStyle = ink; c.fillText("subthreshold slope ≈ " + ss.toFixed(0) + " mV/decade", L + 10, T + 12);
        c.fillText("Vds = " + p.vds.toFixed(2) + " V", L + 10, T + 28);
      }
    }
    function axes(c, L, T, pw, ph, ink, line, ticks, X, label) {
      c.strokeStyle = line; c.lineWidth = 1; c.fillStyle = ink; c.textAlign = "center";
      ticks.forEach(function (t) { c.beginPath(); c.moveTo(X(t), T); c.lineTo(X(t), T + ph); c.stroke(); c.fillText(t.toFixed(1), X(t), T + ph + 14); });
      c.fillText(label, L + pw / 2, T + ph + 28);
      c.strokeStyle = ink; c.strokeRect(L, T, pw, ph);
    }

    function readout() {
      var id = cur(p.vgs, p.vds), d = 1e-3;
      var gm = (cur(p.vgs + d, p.vds) - cur(p.vgs - d, p.vds)) / (2 * d);
      var gds = (cur(p.vgs, p.vds + d) - cur(p.vgs, Math.max(0, p.vds - d))) / (p.vds > d ? 2 * d : d);
      var reg = MOS.region(p.vgs, p.vds, p.vt), vov = p.vgs - p.vt;
      var eq = reg === "cutoff" ? "<math display='block' class='eq'><msub><mi>I</mi><mi mathvariant='normal'>D</mi></msub><mo>≈</mo><msub><mi>I</mi><mi>0</mi></msub><msup><mi>e</mi><mrow><mfrac><mrow><msub><mi>V</mi><mi mathvariant='normal'>GS</mi></msub><mo>−</mo><msub><mi>V</mi><mi>t</mi></msub></mrow><mrow><mi>n</mi><mi>k</mi><mi>T</mi><mo>/</mo><mi>q</mi></mrow></mfrac></mrow></msup></math>" :
        reg === "linear" ? "<math display='block' class='eq'><msub><mi>I</mi><mi mathvariant='normal'>D</mi></msub><mo>=</mo><mi>k</mi><mo lspace='0' rspace='0'>′</mo><mrow><mo>(</mo><mfrac><mrow><mi>W</mi></mrow><mrow><mi>L</mi></mrow></mfrac><mo>)</mo></mrow><mrow><mo>[</mo><mrow><mo>(</mo><msub><mi>V</mi><mi mathvariant='normal'>GS</mi></msub><mo>−</mo><msub><mi>V</mi><mi>t</mi></msub><mo>)</mo></mrow><msub><mi>V</mi><mi mathvariant='normal'>DS</mi></msub><mo>−</mo><mfrac><mrow><msubsup><mi>V</mi><mi>DS</mi><mn>2</mn></msubsup></mrow><mrow><mn>2</mn></mrow></mfrac><mo>]</mo></mrow></math>" : "<math display='block' class='eq'><msub><mi>I</mi><mi mathvariant='normal'>D</mi></msub><mo>=</mo><mfrac><mrow><mn>1</mn></mrow><mrow><mn>2</mn></mrow></mfrac><mi>k</mi><mo lspace='0' rspace='0'>′</mo><mrow><mo>(</mo><mfrac><mrow><mi>W</mi></mrow><mrow><mi>L</mi></mrow></mfrac><mo>)</mo></mrow><msup><mrow><mo>(</mo><msub><mi>V</mi><mi mathvariant='normal'>GS</mi></msub><mo>−</mo><msub><mi>V</mi><mi>t</mi></msub><mo>)</mo></mrow><mn>2</mn></msup><mrow><mo>(</mo><mn>1</mn><mo>+</mo><mi>λ</mi><msub><mi>V</mi><mi mathvariant='normal'>DS</mi></msub><mo>)</mo></mrow></math>";
      read.innerHTML =
        "<span>Region <b>" + reg + "</b></span><span>V<sub>ov</sub> <b>" + vov.toFixed(2) + " V</b></span>" +
        "<span>V<sub>dsat</sub> <b>" + Math.max(0, vov).toFixed(2) + " V</b></span><span>I<sub>D</sub> <b>" + fmtI(id) + "</b></span>" +
        "<span>g<sub>m</sub> <b>" + (gm * 1e3).toFixed(3) + " mS</b></span><span>r<sub>o</sub> <b>" + (gds > 0 ? (1 / gds / 1e3).toFixed(1) + " kΩ" : "∞") + "</b></span>" +
        "<span>g<sub>m</sub>r<sub>o</sub> <b>" + (gds > 0 ? (gm / gds).toFixed(1) : "–") + "</b></span>" +
        "<div class='simnote' style='flex-basis:100%;margin:.2rem 0 0'>" + eq + "</div>";
    }

    function redraw() { drawIV(); readout(); }
    var f2 = function (v) { return v.toFixed(2) + " V"; };
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([["out", "Id–Vds (output)"], ["tr", "Id–Vgs (log, subthreshold)"]], "out", function (v) { view = v; redraw(); })
    ]));
    root.appendChild(el("div", { class: "twocol" }, [xs, iv]));
    root.appendChild(el("div", { class: "controls" }, [
      UI.slider("Vgs", 0, 1.8, 0.01, p.vgs, f2, function (v) { p.vgs = v; redraw(); }),
      UI.slider("Vds", 0, 1.8, 0.01, p.vds, f2, function (v) { p.vds = v; redraw(); }),
      UI.slider("Threshold Vt", 0.3, 0.7, 0.01, p.vt, f2, function (v) { p.vt = v; redraw(); }),
      UI.slider("Width W", 0.42, 5, 0.01, p.W, function (v) { return v.toFixed(2) + " µm"; }, function (v) { p.W = v; redraw(); }),
      UI.slider("Length L", 0.15, 1, 0.01, p.L, function (v) { return v.toFixed(2) + " µm"; }, function (v) { p.L = v; redraw(); })
    ]));
    root.appendChild(read);
    var running = false;
    function frame(ts) { drawXS(ts); if (running) requestAnimationFrame(frame); }
    UI.onVisible(root, function (vis) { if (vis && !running) { running = true; last = 0; requestAnimationFrame(frame); } else if (!vis) running = false; });
    window.addEventListener("resize", redraw);
    redraw(); drawXS(0);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="mosfet"]').forEach(init);
  });
})();
