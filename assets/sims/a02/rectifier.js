/* A02 · Diode circuits.
   Constant-voltage diode model (ideal diode + V_D,on). Half-wave and full-wave rectifiers
   with a smoothing capacitor, and a two-sided limiter. The capacitor follows the input
   while the diodes conduct and discharges through RL (exactly exponential) otherwise. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { mode: "half", vp: 5, f: 1e3, rl: 1e3, c: 100e-6, von: 0.75, vb1: 2, vb2: 1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var read = el("div");
    var ctl = el("div", { class: "controls" });

    function simulate() {
      var T = 1 / s.f, ncyc = 4, N = 4000, dt = ncyc * T / N, tau = s.rl * s.c;
      var nd = s.mode === "full" ? 2 : 1;                   // diode drops in the conduction path
      var ts = [], vi = [], vo = [], on = [];
      // start from the settled peak so the plot shows steady state at once
      var x = s.mode === "lim" ? 0 : Math.max(0, s.vp - nd * s.von);
      var k = Math.exp(-dt / tau);
      for (var n = 0; n <= N; n++) {
        var t = n * dt, v = s.vp * Math.sin(2 * Math.PI * s.f * t), y, c = 0;
        if (s.mode === "lim") {
          var hi = s.vb1 + s.von, lo = -(s.vb2 + s.von);
          y = Math.min(hi, Math.max(lo, v)); c = (v > hi || v < lo) ? 1 : 0;
        } else {
          var src = (s.mode === "full" ? Math.abs(v) : v) - nd * s.von;
          var dec = x * k;
          if (src >= dec) { y = src; c = 1; } else { y = dec; }
          x = y;
        }
        ts.push(t); vi.push(v); vo.push(y); on.push(c);
      }
      return { ts: ts, vi: vi, vo: vo, on: on, T: T };
    }

    function render() {
      var d = simulate();
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 14;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 250 }, { xr: [0, d.ts[d.ts.length - 1]], yr: [-s.vp * 1.15, s.vp * 1.15], xlabel: "time (s)", ylabel: "voltage (V)" });
      // shade where the diodes conduct
      c.save(); c.fillStyle = P.css("--analog"); c.globalAlpha = 0.12;
      for (var i = 0; i < d.ts.length; i++) if (d.on[i]) c.fillRect(f.X(d.ts[i]), f.r.y, Math.max(1, f.X(d.ts[1]) - f.X(0)), f.r.h);
      c.restore();
      P.trace(c, f, d.ts, d.vi, P.css("--ink-3"), 1.5);
      P.trace(c, f, d.ts, d.vo, P.css("--analog"), 2.4);
      P.label(c, L + 8, 26, "vin", P.css("--ink-3"));
      P.label(c, L + 48, 26, "vout", P.css("--analog"));
      P.label(c, L + 98, 26, "shaded: diode(s) conducting", P.css("--ink-3"));

      if (s.mode === "lim") {
        read.innerHTML = "<div class='readout'><span>output clipped at <b>+" + (s.vb1 + s.von).toFixed(2) + " V</b> and <b>−" + (s.vb2 + s.von).toFixed(2) + " V</b></span><span>V<sub>B1</sub> + V<sub>D,on</sub> and −(V<sub>B2</sub> + V<sub>D,on</sub>)</span></div>" +
          "<p class='simnote'>Between the two limits both diodes are off and v<sub>out</sub> = v<sub>in</sub>: the slope of the input-output characteristic is 1. Outside, one diode is on and the slope is 0 (with a series resistor and an ideal diode). Limiters protect inputs from large signals, for example in a receiver front end.</p>";
        return;
      }
      var a = d.ts.length, vmax = -1e9, vmin = 1e9, cnt = 0, from = Math.floor(a / 2);
      for (i = from; i < a; i++) { vmax = Math.max(vmax, d.vo[i]); vmin = Math.min(vmin, d.vo[i]); cnt += d.on[i]; }
      var fr = s.mode === "full" ? 2 * s.f : s.f;
      var hand = vmax / (s.rl * s.c * fr), rip = vmax - vmin, frac = cnt / (a - from);
      read.innerHTML = "<div class='readout'><span>V<sub>out,peak</sub> = <b>" + vmax.toFixed(3) + " V</b> (V<sub>p</sub> − " + (s.mode === "full" ? "2" : "") + "V<sub>D,on</sub>)</span><span>ripple <b>" + P.si(rip, "V") + "</b></span><span>formula V<sub>p</sub>/(R<sub>L</sub>C f<sub>ripple</sub>) = <b>" + P.si(hand, "V") + "</b> (" + (100 * (hand - rip) / rip).toFixed(1) + " % high)</span><span>diodes conduct " + (100 * frac).toFixed(1) + " % of the time</span></div>" +
        "<p class='simnote'>The formula assumes the capacitor discharges for the whole ripple period" + (s.mode === "full" ? " (T/2, because the full-wave output peaks twice per cycle)" : " (T)") + " and that the discharge is linear. Both overestimate the ripple; the error shrinks as R<sub>L</sub>C grows. This simulation uses the constant-voltage diode model, which switches on instantly, so the diodes conduct only briefly. In the lab's ngspice run the exponential diode conducts much longer (15 % of each half-period for the bridge), and the formula is 7 % high for the half-wave and 17 % high for the full-wave rectifier.</p>";
    }

    function rebuild() {
      ctl.innerHTML = "";
      var add = function (x) { ctl.appendChild(x); };
      add(UI.slider("Vp (input peak)", 1, 10, 0.1, s.vp, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vp = v; render(); }));
      add(UI.slider("VD,on", 0, 1, 0.05, s.von, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.von = v; render(); }));
      if (s.mode === "lim") {
        add(UI.slider("VB1", 0, 5, 0.1, s.vb1, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vb1 = v; render(); }));
        add(UI.slider("VB2", 0, 5, 0.1, s.vb2, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vb2 = v; render(); }));
      } else {
        add(P.logSlider("RL", 100, 100e3, s.rl, function (v) { return P.si(v, "Ω"); }, function (v) { s.rl = v; render(); }));
        add(P.logSlider("C", 1e-6, 1e-3, s.c, function (v) { return P.si(v, "F"); }, function (v) { s.c = v; render(); }));
      }
    }
    var seg = UI.seg([["half", "Half-wave + C"], ["full", "Full-wave bridge + C"], ["lim", "Limiter"]], s.mode, function (v) { s.mode = v; rebuild(); render(); });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(read);
    rebuild();
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rectifier"]').forEach(init);
  });
})();
