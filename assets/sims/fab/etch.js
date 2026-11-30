/* Fabrication · poly gate etch: anisotropy, selectivity and over-etch.
   Vertical poly etch rate = 1 (per unit time), lateral rate = 1 − A. The poly clears after T = tpoly;
   the over-etch runs on for OE·T more. From each resist edge the etch front spreads as an ellipse
   (lateral semi-axis (1−A)·t, vertical t), so the sidewall undercut at depth z is (1−A)·sqrt(t² − z²).
   During the over-etch the gate oxide is attacked at 1/S of the poly rate; once it is gone the
   silicon underneath etches as fast as poly. */
(function () {
  "use strict";
  var TPOLY = 300, LINE = 250; // nm

  function init(root) {
    var el = UI.el, A = 0.9, S = 50, OE = 30, tox = 5;
    var cv = el("canvas", { style: "width:100%;height:270px" });
    var out = el("div", { class: "readout" });
    var s1 = UI.slider("Anisotropy A", 0, 1, 0.05, A, function (v) { return v.toFixed(2) + (v === 1 ? " (vertical)" : v === 0 ? " (isotropic)" : ""); }, function (v) { A = v; draw(); });
    var s2 = Plot.logSlider("Selectivity poly : oxide", 2, 300, S, function (v) { return Math.round(v) + " : 1"; }, function (v) { S = v; draw(); });
    var s3 = UI.slider("Over-etch", 0, 100, 5, OE, function (v) { return v + " %"; }, function (v) { OE = v; draw(); });
    var s4 = UI.slider("Gate oxide", 2, 10, 0.5, tox, function (v) { return v + " nm"; }, function (v) { tox = v; draw(); });

    function draw() {
      var g = Plot.setup(cv), c = g.c, W = g.W, H = g.H, css = Plot.css;
      var t = TPOLY * (1 + OE / 100), L = 1 - A;
      var oxLoss = TPOLY * (OE / 100) / S;               // nm of oxide removed in the over-etch
      var punch = oxLoss > tox;
      var siLoss = punch ? (oxLoss - tox) * S : 0;      // silicon etches at the poly rate once exposed
      var under = function (z) { return L * Math.sqrt(Math.max(0, t * t - z * z)); };
      var cdTop = Math.max(0, LINE - 2 * under(0)), cdBot = Math.max(0, LINE - 2 * under(TPOLY));

      // drawing scale: 1 nm horizontal = sx px; poly 300 nm -> 140 px tall; oxide exaggerated so it shows
      var span = 900, sx = (W - 40) / span, x0 = 20, cx = x0 + span / 2 * sx;
      var sy = 140 / TPOLY, top = 40, oxPx = 4 + tox * 2.4, base = top + TPOLY * sy;
      var oxBot = base + oxPx, siTop = oxBot;
      c.save();
      // silicon
      c.fillStyle = "#b7c4d6"; c.fillRect(0, siTop, W, H - siTop);
      // gate oxide: full under the gate, thinned (or gone) elsewhere
      var rem = Math.max(0, tox - oxLoss) / tox;
      c.fillStyle = "#f3e6a6"; c.strokeStyle = "#c9b45c";
      c.fillRect(0, oxBot - oxPx * rem, W, oxPx * rem);
      var gl = cx - (LINE / 2) * sx, gr = cx + (LINE / 2) * sx;
      c.fillRect(gl - under(TPOLY) * sx, base, (LINE + 2 * under(TPOLY)) * sx, oxPx);
      if (punch) { // trenches in the silicon beside the gate
        var d = Math.min(H - siTop - 6, siLoss * sy);
        c.fillStyle = css("--panel");
        c.fillRect(0, siTop, gl - under(TPOLY) * sx, d);
        c.fillRect(gr + under(TPOLY) * sx, siTop, W, d);
        c.strokeStyle = "#d43d3d"; c.lineWidth = 2;
        c.strokeRect(0, siTop, gl - under(TPOLY) * sx, d);
        c.strokeRect(gr + under(TPOLY) * sx, siTop, W - gr - under(TPOLY) * sx, d);
      }
      // poly gate with undercut sidewalls
      c.fillStyle = "#e9a1a1"; c.strokeStyle = "#b85d5d"; c.lineWidth = 1;
      c.beginPath();
      var N = 30, i, z;
      for (i = 0; i <= N; i++) { z = TPOLY * i / N; c.lineTo(gl + under(z) * sx, top + z * sy); }
      for (i = N; i >= 0; i--) { z = TPOLY * i / N; c.lineTo(gr - under(z) * sx, top + z * sy); }
      c.closePath();
      if (cdTop > 0 || cdBot > 0) { c.fill(); c.stroke(); }
      // resist on top (the drawn line width)
      c.fillStyle = "#8a6fd1"; c.fillRect(gl, top - 22, LINE * sx, 22);
      c.fillStyle = "#fff"; c.font = "12px " + css("--sans"); c.textAlign = "center";
      c.fillText("resist (" + LINE + " nm line)", cx, top - 7);
      c.fillStyle = css("--ink-2"); c.textAlign = "left";
      c.fillText("poly " + TPOLY + " nm", 8, top + 14);
      c.textAlign = "right"; c.fillText("gate oxide (drawn thicker) ↓", W - 8, base - 6); c.textAlign = "left";
      c.fillText("silicon", 8, H - 8);
      c.restore();

      var status = cdTop <= 0 ? '<b style="color:#d43d3d">gate etched away: the line is lost</b>'
        : punch ? '<b style="color:#d43d3d">oxide punched through: ' + Math.round(siLoss) + " nm of silicon etched in the source/drain area</b>"
        : '<b style="color:var(--ok)">stopped on the oxide: ' + (tox - oxLoss).toFixed(1) + " nm left</b>";
      out.innerHTML =
        "<span>CD at top <b>" + Math.round(cdTop) + " nm</b></span>" +
        "<span>CD at bottom <b>" + Math.round(cdBot) + " nm</b></span>" +
        "<span>CD loss <b>" + Math.round(LINE - cdBot) + " nm</b></span>" +
        "<span>oxide removed <b>" + oxLoss.toFixed(1) + " nm</b></span>" +
        "<span>" + status + "</span>";
    }
    root.appendChild(el("div", { class: "simbar" }, [s1, s2, s3, s4]));
    root.appendChild(cv);
    root.appendChild(out);
    root.appendChild(el("p", { class: "simnote", text: "Try A = 0 (a wet etch): the gate shrinks by about the film thickness on each side, which is useless for a 250 nm line. Then set A = 0.95 and lower the selectivity: even a vertical etch fails if it cannot stop on 5 nm of oxide during the over-etch that every wafer needs." }));
    draw();
    window.addEventListener("resize", draw);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="etch"]').forEach(init);
  });
})();
