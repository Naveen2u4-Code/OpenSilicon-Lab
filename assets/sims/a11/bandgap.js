/* A11 · References.
   bandgap:  VREF(T) = VBE(T, I(T)) + K · VT ln n, with the same junction model as the lab
             (IS(T) = IS (T/Tnom)^XTI exp((T/Tnom − 1) EG/VT)) and a PTAT bias I = VT ln n / R1.
             Top: VBE (CTAT), K·VT ln n (PTAT) and their sum from −40 to 125 °C. Bottom: VREF − VREF(27 °C) in mV.
   selfbias: the two branch voltages of the self-biased core versus current, VX = VBE(I) and
             VY = I R1 + VBE(I/n). They meet at I = 0 and at I0 = VT ln n / R1. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var KQ = 8.617333e-5, TNOM = 300.15, IS = 1e-17;

  function vbeF(T, I, eg, xti, area) {
    var vt = KQ * T, ist = (area || 1) * IS * Math.pow(T / TNOM, xti) * Math.exp((T / TNOM - 1) * eg / vt);
    return vt * Math.log(I / ist);
  }

  function bandgap(root) {
    var s = { k: 8.31, n: 8, i0: 10e-6, eg: 1.11, xti: 3, err: 0 };
    var cvA = el("canvas", { class: "plotcanvas", style: "height:230px" });
    var cvB = el("canvas", { class: "plotcanvas", style: "height:190px" });
    var out = el("div");
    function parts(c) {
      var T = c + 273.15, vt = KQ * T, r1 = KQ * TNOM * Math.log(s.n) / s.i0;
      var I = vt * Math.log(s.n) / r1;
      var vb = vbeF(T, I, s.eg, s.xti), pt = s.k * (1 + s.err / 100) * vt * Math.log(s.n);
      return { vbe: vb, ptat: pt, vref: vb + pt };
    }
    function zeroTcK(c) {   // K that makes dVREF/dT = 0 at c (VREF is linear in K)
      var d = 0.01, a = parts(c + d), b = parts(c - d);
      var dv = (a.vbe - b.vbe) / (2 * d), dp = (a.ptat - b.ptat) / (2 * d) / (s.k * (1 + s.err / 100));
      return -dv / dp / (1 + s.err / 100);
    }
    function peakAt() {   // temperature of the VREF maximum (unbounded search, 0.1 °C steps)
      var best = -1e9, tb = 0;
      for (var c = -150; c <= 300; c += 0.1) { var v = parts(c).vref; if (v > best) { best = v; tb = c; } }
      return tb;
    }
    function peakShift() { var e = s.err, a = peakAt(); s.err = 0; var b = peakAt(); s.err = e; return Math.abs(a - b); }
    function render() {
      var cs = P.linspace(-40, 125, 166), pr = cs.map(parts);
      var v27 = parts(27).vref, vr = pr.map(function (p) { return p.vref; });
      var vmax = Math.max.apply(null, vr), vmin = Math.min.apply(null, vr), ipk = vr.indexOf(vmax);
      var ppm = (vmax - vmin) / v27 / 165 * 1e6;
      var g = P.setup(cvA), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 180 }, { xr: [-40, 125], yr: [0, 1.4], xlabel: "temperature (°C)", ylabel: "V" });
      P.trace(c, f, cs, pr.map(function (p) { return p.vbe; }), P.css("--digital"), 2.2);
      P.trace(c, f, cs, pr.map(function (p) { return p.ptat; }), P.css("--ok"), 2.2);
      P.trace(c, f, cs, vr, P.css("--analog"), 2.6);
      P.label(c, f.X(110), f.Y(pr[150].vbe) + 16, "VBE", P.css("--digital"), "center");
      P.label(c, f.X(110), f.Y(pr[150].ptat) - 8, "K·VT ln n", P.css("--ok"), "center");
      P.label(c, f.X(-30), f.Y(vr[10]) - 8, "VREF", P.css("--analog"), "left");
      var gb = P.setup(cvB), cb = gb.c;
      var dmv = vr.map(function (v) { return 1000 * (v - v27); });
      var span = Math.max(2, Math.max.apply(null, dmv.map(Math.abs)) * 1.15);
      var fb = P.frame(cb, { x: L, y: 10, w: w, h: 140 }, { xr: [-40, 125], yr: [-span, span], xlabel: "temperature (°C)", ylabel: "VREF − VREF(27°C), mV" });
      P.hline(cb, fb, 0, P.css("--ink-3"));
      P.trace(cb, fb, cs, dmv, P.css("--analog"), 2.4);
      if (ipk > 0 && ipk < cs.length - 1) P.dot(cb, fb, cs[ipk], dmv[ipk], P.css("--analog"));
      var kz = zeroTcK(27);
      out.innerHTML = "<div class='readout'><span>VREF(27 °C) = <b>" + v27.toFixed(4) + " V</b></span>" +
        "<span>peak at <b>" + (ipk > 0 && ipk < cs.length - 1 ? cs[ipk].toFixed(0) + " °C" : "outside −40…125 °C") + "</b></span>" +
        "<span>drift (box) <b>" + ppm.toFixed(1) + " ppm/°C</b></span><span>K for zero TC at 27 °C <b>" + kz.toFixed(3) + "</b></span>" +
        "<span>R1 = <b>" + P.si(KQ * TNOM * Math.log(s.n) / s.i0, "Ω") + "</b>, R2 = <b>" + P.si(s.k * KQ * TNOM * Math.log(s.n) / s.i0, "Ω") + "</b></span></div>" +
        "<p class='simnote'>" + (Math.abs(s.err) > 0.2 ? "A " + s.err.toFixed(1) + " % error in the PTAT term (mirror mismatch, λ, op-amp offset, resistor ratio) tilts the curve: the peak moves " + peakShift().toFixed(0) + " °C and the drift becomes " + ppm.toFixed(1) + " ppm/°C. This is why bandgaps are trimmed." :
          s.xti !== 3 ? "XTI sets how strongly IS rises with temperature, and with it the curvature of VBE(T). The parabola left after the linear terms cancel comes from this T ln T term." :
          "The linear parts of VBE and K·VT ln n cancel at one temperature; what remains is a downward parabola from the T ln T term in VBE. Its height sets the drift of a first-order bandgap: around 10 ppm/°C over −40 to 125 °C.") + "</p>";
    }
    var sl = {
      k: UI.slider("K = R2/R1", 6, 11, 0.01, s.k, function (v) { return v.toFixed(2); }, function (v) { s.k = v; render(); }),
      n: UI.slider("n (area ratio)", 2, 24, 1, s.n, function (v) { return v; }, function (v) { s.n = v; render(); }),
      i0: P.logSlider("I at 27 °C", 1e-6, 100e-6, s.i0, function (v) { return P.si(v, "A"); }, function (v) { s.i0 = v; render(); }),
      xti: UI.slider("XTI", 2, 4.5, 0.1, s.xti, function (v) { return v.toFixed(1); }, function (v) { s.xti = v; render(); }),
      err: UI.slider("PTAT error (%)", -3, 3, 0.1, s.err, function (v) { return v.toFixed(1) + " %"; }, function (v) { s.err = v; render(); })
    };
    var ctl = el("div", { class: "controls" }, [sl.k, sl.n, sl.i0, sl.xti, sl.err]);
    function setK(v) { s.k = v; sl.k.input.value = v.toFixed(2); sl.k.refresh(); render(); }
    var chips = el("div", { class: "chips" }, [
      el("button", { type: "button", class: "chip", text: "Lab design", onclick: function () {
        s.n = 8; s.i0 = 10e-6; s.xti = 3; s.err = 0;
        sl.n.input.value = 8; sl.n.refresh(); sl.i0.setValue(10e-6); sl.xti.input.value = 3; sl.xti.refresh(); sl.err.input.value = 0; sl.err.refresh(); setK(8.31);
      } }),
      el("button", { type: "button", class: "chip", text: "Zero TC at 27 °C", onclick: function () { setK(zeroTcK(27)); } }),
      el("button", { type: "button", class: "chip", text: "Zero TC at 42.5 °C (centre)", onclick: function () { setK(zeroTcK(42.5)); } })
    ]);
    root.appendChild(chips); root.appendChild(cvA); root.appendChild(cvB); root.appendChild(ctl); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  function selfbias(root) {
    var s = { r1: 5.38e3, n: 8 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:250px" });
    var out = el("div");
    function render() {
      var T = TNOM, Is = P.logspace(1e-9, 1e-3, 400);
      var vx = Is.map(function (i) { return vbeF(T, i, 1.11, 3); });
      var vy = Is.map(function (i) { return i * s.r1 + vbeF(T, i, 1.11, 3, s.n); });
      var i0 = KQ * T * Math.log(s.n) / s.r1;
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 200 }, { xr: [1e-9, 1e-3], yr: [0.3, 1.2], xlog: true, xlabel: "core current I (A)", ylabel: "branch voltage (V)" });
      P.trace(c, f, Is, vx, P.css("--digital"), 2.4);
      P.trace(c, f, Is, vy, P.css("--analog"), 2.4);
      P.vline(c, f, i0, P.css("--ok"));
      P.dot(c, f, i0, vbeF(T, i0, 1.11, 3), P.css("--ok"));
      P.label(c, f.X(2e-9), f.Y(vx[20]) - 8, "VX = VBE(I)", P.css("--digital"));
      P.label(c, f.X(2e-9), f.Y(vy[20]) + 16, "VY = I·R1 + VBE(I/n)", P.css("--analog"));
      out.innerHTML = "<div class='readout'><span>operating point I<sub>0</sub> = VT ln n / R1 = <b>" + P.si(i0, "A") + "</b></span><span>VBE there <b>" + vbeF(T, i0, 1.11, 3).toFixed(3) + " V</b></span></div>" +
        "<p class='simnote'>The core forces VX = VY. Below I<sub>0</sub> the bigger junction needs less voltage (VY &lt; VX); above it the resistor's drop wins (VY &gt; VX). The curves cross once at I<sub>0</sub>, but I = 0 also satisfies every equation: no current, no voltages, nothing to start the loop. With level-1 MOSFETs (no subthreshold current) and no start-up circuit, the lab's X2 sits there forever. A start-up circuit injects current only while the core is off.</p>";
    }
    var ctl = el("div", { class: "controls" }, [
      P.logSlider("R1", 500, 100e3, s.r1, function (v) { return P.si(v, "Ω"); }, function (v) { s.r1 = v; render(); }),
      UI.slider("n (area ratio)", 2, 24, 1, s.n, function (v) { return v; }, function (v) { s.n = v; render(); })
    ]);
    root.appendChild(cv); root.appendChild(ctl); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="bandgap"]').forEach(bandgap);
    document.querySelectorAll('[data-sim="selfbias"]').forEach(selfbias);
  });
})();
