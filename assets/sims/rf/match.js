/* RF · L-network impedance matching on a Smith chart.
   Load ZL = RL + jXL is matched to Z0 = 50 Ω with one series and one shunt reactance (Pozar §5.1):
     shunt element next to the load (needs RL² + XL² ≥ Z0·RL):
       B = [XL ± sqrt(RL/Z0)·sqrt(RL² + XL² − Z0·RL)] / (RL² + XL²),  X = 1/B + XL·Z0/RL − Z0/(B·RL)
     series element next to the load (needs RL < Z0):
       X = ±sqrt(RL·(Z0 − RL)) − XL,  B = ±sqrt((Z0 − RL)/RL) / Z0
   Each reactance is realised as an L or a C at f0, and S11 is then swept over frequency. */
(function () {
  "use strict";
  var Z0 = 50;

  // complex helpers: [re, im]
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function div(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function inv(a) { return div([1, 0], a); }
  function gamma(z) { return div([z[0] - 1, z[1]], [z[0] + 1, z[1]]); } // z normalised to Z0
  function mag(a) { return Math.hypot(a[0], a[1]); }

  function solutions(RL, XL) {
    var out = [], m2 = RL * RL + XL * XL;
    if (m2 - Z0 * RL >= -1e-9) [1, -1].forEach(function (s) {
      var B = (XL + s * Math.sqrt(RL / Z0) * Math.sqrt(Math.max(0, m2 - Z0 * RL))) / m2;
      if (Math.abs(B) < 1e-12) return;
      out.push({ topo: "shunt", B: B, X: 1 / B + XL * Z0 / RL - Z0 / (B * RL) });
    });
    if (RL < Z0) [1, -1].forEach(function (s) {
      out.push({ topo: "series", X: s * Math.sqrt(RL * (Z0 - RL)) - XL, B: s * Math.sqrt((Z0 - RL) / RL) / Z0 });
    });
    // keep only solutions that really give Zin = Z0 (guards the edge cases)
    return out.filter(function (s) { var z = zin(s, RL, XL, 1, 1); return Math.abs(z[0] - Z0) < 1e-6 * Z0 && Math.abs(z[1]) < 1e-6 * Z0; });
  }

  // impedance of a reactance X realised at f0, seen at frequency ratio k = f/f0
  function zSeries(X, k) { return X >= 0 ? [0, X * k] : [0, X / k]; }
  // admittance of a susceptance B realised at f0 (B > 0: capacitor, B < 0: inductor)
  function yShunt(B, k) { return B >= 0 ? [0, B * k] : [0, B / k]; }
  function zLoad(RL, XL, k) { return [RL, XL >= 0 ? XL * k : XL / k]; }
  function zin(s, RL, XL, k) {
    var zl = zLoad(RL, XL, k);
    if (s.topo === "shunt") return add(inv(add(inv(zl), yShunt(s.B, k))), zSeries(s.X, k));
    return inv(add(inv(add(zl, zSeries(s.X, k))), yShunt(s.B, k)));
  }

  function part(kind, val, w) { // kind: "series" reactance or "shunt" susceptance
    if (kind === "series") return val >= 0 ? "series L = " + Plot.si(val / w, "H") : "series C = " + Plot.si(-1 / (w * val), "F");
    return val >= 0 ? "shunt C = " + Plot.si(val / w, "F") : "shunt L = " + Plot.si(-1 / (w * val), "H");
  }
  function short(kind, val) { return kind === "series" ? (val >= 0 ? "series L" : "series C") : (val >= 0 ? "shunt C" : "shunt L"); }

  function init(root) {
    var el = UI.el, f0 = 2.4e9, RL = 12, XL = -20, pick = 0;
    var smith = el("canvas", { style: "width:100%;height:340px" });
    var plot = el("canvas", { style: "width:100%;height:340px" });
    var out = el("div", { class: "readout" });
    var segBox = el("div", { class: "simbar" });
    var s1 = Plot.logSlider("Frequency f0", 10e6, 6e9, f0, function (v) { return Plot.si(v, "Hz"); }, function (v) { f0 = v; draw(); });
    var s2 = UI.slider("Load R", 5, 250, 1, RL, function (v) { return v + " Ω"; }, function (v) { RL = v; draw(); });
    var s3 = UI.slider("Load X", -150, 150, 1, XL, function (v) { return (v >= 0 ? "+" : "−") + Math.abs(v) + " Ω"; }, function (v) { XL = v; draw(); });

    function drawSmith(path1, path2, zl) {
      var g = Plot.setup(smith), c = g.c, R = Math.min(g.W, g.H) / 2 - 18, cx = g.W / 2, cy = g.H / 2;
      var P = function (G) { return [cx + R * G[0], cy - R * G[1]]; };
      var grid = Plot.css("--line"), ink3 = Plot.css("--ink-3");
      c.save();
      c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.fillStyle = "#fff"; c.fill();
      c.clip();
      c.lineWidth = 1; c.strokeStyle = grid;
      [0.2, 0.5, 1, 2, 5].forEach(function (r) { // constant-resistance circles
        c.beginPath(); c.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 2 * Math.PI); c.stroke();
      });
      [0.2, 0.5, 1, 2, 5].forEach(function (x) { // constant-reactance arcs
        [1, -1].forEach(function (s) { c.beginPath(); c.arc(cx + R, cy - s * R / x, R / x, 0, 2 * Math.PI); c.stroke(); });
      });
      c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
      // r = 1 and g = 1 circles: every L-match ends on one of them
      c.setLineDash([5, 4]); c.strokeStyle = ink3;
      c.beginPath(); c.arc(cx + R / 2, cy, R / 2, 0, 2 * Math.PI); c.stroke();
      c.beginPath(); c.arc(cx - R / 2, cy, R / 2, 0, 2 * Math.PI); c.stroke();
      c.setLineDash([]);
      function line(pts, col) {
        c.strokeStyle = col; c.lineWidth = 3; c.beginPath();
        pts.forEach(function (z, i) { var p = P(gamma(z)); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
        c.stroke();
      }
      if (path1) { line(path1, Plot.css("--analog")); line(path2, Plot.css("--rf")); }
      c.restore();
      c.strokeStyle = ink3; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
      function mark(z, col, txt, dx) {
        var p = P(gamma(z)); c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], 5, 0, 2 * Math.PI); c.fill();
        Plot.label(c, p[0] + (dx || 8), p[1] - 8, txt, col, dx < 0 ? "right" : "left");
      }
      if (path1) mark(path1[path1.length - 1], Plot.css("--ink-2"), "via", 8);
      mark(zl, "#d64545", "load", -8);
      mark([1, 0], Plot.css("--ok"), "50 Ω", 8);
      c.fillStyle = ink3; c.font = "11px " + Plot.css("--mono"); c.textAlign = "center";
      c.fillText("r = 1", cx + R / 2, cy + 14); c.fillText("g = 1", cx - R / 2, cy + 14);
      c.fillText("+jx (inductive)", cx, cy - R - 5); c.fillText("−jx (capacitive)", cx, cy + R + 13);
    }

    function draw() {
      var sols = solutions(RL, XL), w = 2 * Math.PI * f0, zl = [RL / Z0, XL / Z0];
      if (pick >= sols.length) pick = 0;
      segBox.innerHTML = "";
      if (sols.length) {
        segBox.appendChild(el("span", { class: "muted", text: "Solution:" }));
        segBox.appendChild(UI.seg(sols.map(function (s, i) {
          var a = s.topo === "shunt" ? short("shunt", s.B) + " + " + short("series", s.X) : short("series", s.X) + " + " + short("shunt", s.B);
          return [i, (i + 1) + ": " + a];
        }), pick, function (v) { pick = v; draw(); }));
      }
      var s = sols[pick], p1 = null, p2 = null, N = 60;
      if (s) {
        var b = s.B * Z0, x = s.X / Z0, i, t;
        p1 = []; p2 = [];
        if (s.topo === "shunt") {
          var yl = inv(zl);
          for (i = 0; i <= N; i++) { t = i / N; p1.push(inv(add(yl, [0, b * t]))); }
          var z1 = p1[N];
          for (i = 0; i <= N; i++) { t = i / N; p2.push(add(z1, [0, x * t])); }
        } else {
          for (i = 0; i <= N; i++) { t = i / N; p1.push(add(zl, [0, x * t])); }
          var y1 = inv(p1[N]);
          for (i = 0; i <= N; i++) { t = i / N; p2.push(inv(add(y1, [0, b * t]))); }
        }
      }
      drawSmith(p1, p2, zl);

      // S11 against frequency, matched and unmatched
      var g = Plot.setup(plot), c = g.c, K = Plot.linspace(0.5, 1.5, 301);
      var f = Plot.frame(c, { x: 50, y: 12, w: g.W - 64, h: g.H - 52 }, {
        xr: [0.5 * f0, 1.5 * f0], yr: [-40, 0], xlabel: "frequency", ylabel: "S11 (dB)",
        xfmt: function (v) { return Plot.si(v, "Hz", 2).replace(" ", ""); }, yfmt: function (v) { return v.toFixed(0); }
      });
      var F = K.map(function (k) { return k * f0; });
      var raw = K.map(function (k) { var zz = zLoad(RL, XL, k); return 20 * Math.log10(Math.max(1e-4, mag(gamma([zz[0] / Z0, zz[1] / Z0])))); });
      Plot.hline(c, f, -10, Plot.css("--ok"), [5, 4]);
      Plot.label(c, f.r.x + 6, f.Y(-10) - 5, "−10 dB (VSWR 1.9)", Plot.css("--ok"));
      Plot.trace(c, f, F, raw, Plot.css("--ink-3"), 1.8, [6, 4]);
      var bw = null;
      if (s) {
        var m = K.map(function (k) { var z = zin(s, RL, XL, k); return 20 * Math.log10(Math.max(1e-4, mag(gamma([z[0] / Z0, z[1] / Z0])))); });
        Plot.trace(c, f, F, m, Plot.css("--rf"), 2.5);
        var lo = 150, hi = 150;
        while (lo > 0 && m[lo - 1] < -10) lo--;
        while (hi < 300 && m[hi + 1] < -10) hi++;
        if (lo > 0 && hi < 300) bw = (K[hi] - K[lo]) * f0;
        else bw = Infinity;
        if (isFinite(bw)) { Plot.vline(c, f, K[lo] * f0, Plot.css("--rf"), [3, 3]); Plot.vline(c, f, K[hi] * f0, Plot.css("--rf"), [3, 3]); }
      }
      Plot.label(c, f.r.x + f.r.w - 6, f.Y(-33), "matched", Plot.css("--rf"), "right");
      Plot.label(c, f.r.x + f.r.w - 6, f.Y(-36.5), "load alone (dashed)", Plot.css("--ink-3"), "right");

      var GL = gamma(zl), mg = mag(GL);
      var html =
        "<span>|ΓL| <b>" + mg.toFixed(3) + " ∠ " + (Math.atan2(GL[1], GL[0]) * 180 / Math.PI).toFixed(0) + "°</b></span>" +
        "<span>VSWR unmatched <b>" + (mg < 0.999 ? ((1 + mg) / (1 - mg)).toFixed(2) : "∞") + "</b></span>" +
        "<span>return loss unmatched <b>" + (-20 * Math.log10(Math.max(mg, 1e-6))).toFixed(1) + " dB</b></span>";
      if (s) {
        var first = s.topo === "shunt" ? part("shunt", s.B, w) : part("series", s.X, w);
        var second = s.topo === "shunt" ? part("series", s.X, w) : part("shunt", s.B, w);
        html += "<span>next to load <b>" + first + "</b></span><span>toward source <b>" + second + "</b></span>" +
          "<span>−10 dB bandwidth <b>" + (isFinite(bw) ? Plot.si(bw, "Hz") + " (" + (100 * bw / f0).toFixed(1) + "%)" : "wider than the plot") + "</b></span>";
      } else html += "<span><b>no L-match: the load is already 50 Ω</b></span>";
      out.innerHTML = html;
    }

    root.appendChild(el("div", { class: "simbar" }, [s1, s2, s3]));
    root.appendChild(segBox);
    root.appendChild(el("div", { class: "rf-two" }, [smith, plot]));
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", html: "Z0 = 50 Ω. On the Smith chart the <b style='color:var(--analog)'>orange</b> arc is the element next to the load and the <b style='color:var(--rf)'>blue</b> arc the element toward the source: a series element moves the point along a circle of constant resistance, a shunt element along a circle of constant conductance. Every L-match therefore lands first on the r = 1 or the g = 1 circle (dashed). The load reactance is realised as an L or C at f0, so the S11 sweep shows how narrow the match is. Try a load far from 50 Ω (R = 5 Ω): the match gets narrower because the network Q rises as √(R<sub>high</sub>/R<sub>low</sub> − 1)." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-match"]').forEach(init);
  });
})();
