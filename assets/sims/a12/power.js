/* A12 · Power management.
   ldo:  small-signal model of the lab LDO at a chosen load current. Loop: OTA (A1 = 76, output pole from
         0.1 pF), gate driver (follower gm 0.38 mS into Cg = 10 pF, or no driver: the OTA drives Cg directly),
         pass device gmp = sqrt(2 KP W/L I), output node Ro = 1/(λI + 1/200k) with CL and its ESR.
         Bode plot of the loop gain, and the output's response to a load-current step (state equations, RK4).
   buck: switch node, inductor current and output ripple of a buck converter, simulated cycle by cycle
         (synchronous: current may go negative; diode: the current stops at zero, giving DCM). */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function ldo(root) {
    var s = { il: 10e-3, di: 9.9e-3, cl: 1e-6, esr: 1e-3, buf: true };
    var A1 = 75.9, G1 = 0.95e-6, CO = 0.1e-12, CG = 10e-12, GMF = 0.382e-3, KPWL = 80e-6 * 6250, LAM = 0.1, RDIV = 200e3, BETA = 0.5;
    var cvB = el("canvas", { class: "plotcanvas", style: "height:280px" });
    var cvT = el("canvas", { class: "plotcanvas", style: "height:200px" });
    var out = el("div");
    function model() {
      var m = {};
      m.gmp = Math.sqrt(2 * KPWL * s.il);
      m.ro = 1 / (LAM * s.il + 1 / RDIV);
      // without the buffer the OTA output sits near VIN - VSG (about 1.1 V), where its gain is lower:
      // ngspice gives a loop gain of 60 dB instead of 72 dB, i.e. A1 = 19.3 and an output conductance of 3.74 uS
      m.a1 = s.buf ? A1 : 19.3; m.g1 = s.buf ? G1 : 3.74e-6;
      m.t0 = m.a1 * m.gmp * m.ro * BETA;
      m.pOta = m.g1 / (2 * Math.PI * (s.buf ? CO : CO + CG));
      m.pGate = s.buf ? GMF / (2 * Math.PI * CG) : Infinity;
      m.pOut = 1 / (2 * Math.PI * m.ro * s.cl);
      m.z = 1 / (2 * Math.PI * s.esr * s.cl);
      return m;
    }
    function T(m, f) {
      var re = m.t0, im = 0;
      function mul(a, b) { var r = re * a - im * b; im = re * b + im * a; re = r; }
      function div(a, b) { var d = a * a + b * b; mul(a / d, -b / d); }
      div(1, f / m.pOut); div(1, f / m.pOta); if (isFinite(m.pGate)) div(1, f / m.pGate);
      mul(1, f / m.z);
      return { re: re, im: im };
    }
    function step(m, tEnd) {
      // states: vo (OTA output), vg (gate), vc (capacitor voltage). Small-signal; the load current steps by +di at t = 0.
      // Capacitor current from KCL at the output: ic = (ip - di - vc/Ro) / (1 + ESR/Ro); vout = vc + ESR ic.
      var co = s.buf ? CO : CO + CG, g1 = m.g1, gm1 = m.a1 * m.g1;
      var tauMin = Math.min(co / g1, s.buf ? CG / GMF : Infinity);
      var N = Math.max(3000, Math.min(300000, Math.ceil(tEnd / (0.4 * tauMin)))), dt = tEnd / N, every = Math.max(1, Math.floor(N / 1200));
      var x = [0, 0, 0], ts = [], ys = [];
      function ic(x) { return (-m.gmp * x[1] - s.di - x[2] / m.ro) / (1 + s.esr / m.ro); }
      function vout(x) { return x[2] + s.esr * ic(x); }
      function d(x) {
        var v = vout(x);
        var dvo = (gm1 * BETA * v - g1 * x[0]) / co;
        var dvg = s.buf ? GMF * (x[0] - x[1]) / CG : dvo;
        return [dvo, dvg, ic(x) / s.cl];
      }
      for (var n = 0; n <= N; n++) {
        if (n % every === 0) { ts.push(n * dt); ys.push(vout(x)); }
        var k1 = d(x), k2 = d(x.map(function (v, i) { return v + dt / 2 * k1[i]; })), k3 = d(x.map(function (v, i) { return v + dt / 2 * k2[i]; })), k4 = d(x.map(function (v, i) { return v + dt * k3[i]; }));
        x = x.map(function (v, i) { return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); });
        if (!s.buf) x[1] = x[0];
        if (!isFinite(x[2]) || Math.abs(x[2]) > 1e3) break;
      }
      return { ts: ts, ys: ys };
    }
    function render() {
      var m = model(), fs = P.logspace(1, 1e8, 500), ph = [], db = [];
      var prev = 0;
      fs.forEach(function (f, i) {
        var t = T(m, f), p = Math.atan2(t.im, t.re) * 180 / Math.PI;
        if (i > 0) { while (p - prev > 180) p -= 360; while (p - prev < -180) p += 360; }
        prev = p; ph.push(p); db.push(20 * Math.log10(Math.hypot(t.re, t.im)));
      });
      var fu = null, pm = null;
      for (var i = 1; i < fs.length; i++) if (db[i - 1] > 0 && db[i] <= 0) {
        var a = db[i - 1] / (db[i - 1] - db[i]);
        fu = Math.pow(10, Math.log10(fs[i - 1]) + a * (Math.log10(fs[i]) - Math.log10(fs[i - 1])));
        pm = 180 + ph[i - 1] + a * (ph[i] - ph[i - 1]); break;
      }
      var g = P.setup(cvB), c = g.c, L = 60, w = g.W - L - 16;
      var fm = P.frame(c, { x: L, y: 10, w: w, h: 125 }, { xr: [1, 1e8], yr: [-60, 120], xlog: true, ylabel: "|T| dB", noxlabels: true, yticks: [-60, 0, 60, 120] });
      P.hline(c, fm, 0, P.css("--ink-3"));
      P.trace(c, fm, fs, db, P.css("--analog"), 2.4);
      var fp = P.frame(c, { x: L, y: 145, w: w, h: 105 }, { xr: [1, 1e8], yr: [-270, 0], xlog: true, ylabel: "∠T °", xlabel: "frequency (Hz)", yticks: [-270, -180, -90, 0] });
      P.hline(c, fp, -180, "#d64545");
      P.trace(c, fp, fs, ph, P.css("--digital"), 2.4);
      if (fu) { P.vline(c, fm, fu, P.css("--ok")); P.vline(c, fp, fu, P.css("--ok")); }
      var tEnd = Math.min(2e-3, Math.max(2e-6, 12 / (2 * Math.PI * (fu || m.pOut))));
      var st = step(m, tEnd), mv = st.ys.map(function (v) { return v * 1000; });
      var lo = Math.min.apply(null, mv), hi = Math.max.apply(null, mv);
      var gt = P.setup(cvT), ct = gt.c;
      var span = Math.max(Math.abs(lo), Math.abs(hi), 0.1) * 1.15;
      var ft = P.frame(ct, { x: L, y: 10, w: w, h: 150 }, { xr: [0, tEnd], yr: [-span, Math.max(span * 0.3, hi * 1.15)], xlabel: "time after the load step (s)", ylabel: "ΔVOUT (mV)" });
      P.hline(ct, ft, 0, P.css("--ink-3"));
      P.trace(ct, ft, st.ts, mv, P.css("--analog"), 2.4);
      var zo = m.ro / (1 + m.t0);
      out.innerHTML = "<div class='readout'><span>T<sub>0</sub> = <b>" + (20 * Math.log10(m.t0)).toFixed(1) + " dB</b></span><span>f<sub>u</sub> = <b>" + P.si(fu, "Hz") + "</b></span>" +
        "<span>PM = <b style='color:" + (pm > 45 ? "var(--ok)" : pm > 0 ? "var(--warn)" : "#c03535") + "'>" + (pm !== null ? pm.toFixed(1) + "°" : "–") + "</b></span>" +
        "<span>output pole <b>" + P.si(m.pOut, "Hz") + "</b></span><span>ESR zero <b>" + P.si(m.z, "Hz") + "</b></span>" +
        "<span>Z<sub>out</sub> at DC <b>" + P.si(zo, "Ω") + "</b></span><span>undershoot <b>" + P.si(-lo / 1000, "V") + "</b></span></div>" +
        "<p class='simnote'>" +
          (!s.buf ? "No buffer: the 10 pF gate now hangs on the amplifier's output resistance, a pole near 60 kHz, inside the loop's bandwidth. In the lab the large-signal dip is far worse (176 mV) because the amplifier must also slew the gate. " : "") +
          (pm !== null && pm < 30 ? "Too little phase margin: the load step rings. The output pole is no longer far enough below the amplifier and gate poles. An ESR zero near f<sub>u</sub>, a larger C<sub>L</sub> or a faster gate driver rescues it." :
          s.buf ? "With a large output capacitor the output pole is the dominant pole, and it moves with the load: g<sub>mp</sub> rises as √I and R<sub>o</sub> falls as 1/I, so f<sub>u</sub> = T<sub>0</sub>·f<sub>out</sub> ≈ βA<sub>1</sub>g<sub>mp</sub>/(2πC<sub>L</sub>) rises with load and the phase margin is worst at full load." : "") + "</p>";
    }
    var sl = {
      il: P.logSlider("load current", 10e-6, 20e-3, s.il, function (v) { return P.si(v, "A"); }, function (v) { s.il = v; render(); }),
      di: P.logSlider("load step", 10e-6, 20e-3, s.di, function (v) { return P.si(v, "A"); }, function (v) { s.di = v; render(); }),
      cl: P.logSlider("CL", 10e-9, 10e-6, s.cl, function (v) { return P.si(v, "F"); }, function (v) { s.cl = v; render(); }),
      esr: P.logSlider("ESR", 1e-3, 2, s.esr, function (v) { return P.si(v, "Ω"); }, function (v) { s.esr = v; render(); })
    };
    var buf = UI.seg([["on", "gate buffer"], ["off", "no buffer"]], "on", function (v) { s.buf = v === "on"; render(); });
    var chips = el("div", { class: "chips" });
    chips.appendChild(buf);
    [["Lab: 10 mA, 1 µF", { il: 10e-3, cl: 1e-6, esr: 1e-3 }], ["CL = 100 nF", { il: 10e-3, cl: 100e-9, esr: 1e-3 }], ["ESR 0.5 Ω", { il: 10e-3, cl: 1e-6, esr: 0.5 }], ["Light load 0.1 mA", { il: 0.1e-3, cl: 1e-6, esr: 1e-3 }]].forEach(function (p) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () {
        Object.keys(p[1]).forEach(function (k) { s[k] = p[1][k]; sl[k].setValue(p[1][k]); }); render();
      } }));
    });
    root.appendChild(chips); root.appendChild(cvB); root.appendChild(cvT);
    root.appendChild(el("div", { class: "controls" }, [sl.il, sl.di, sl.cl, sl.esr])); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  function buck(root) {
    var s = { vin: 3.3, d: 0.4, f: 1e6, l: 2.2e-6, c: 10e-6, r: 1.32, ron: 0.05, sync: true };
    var cv = el("canvas", { class: "plotcanvas", style: "height:330px" });
    var out = el("div");
    function simulate() {
      var T = 1 / s.f, M = 400, dt = T / M;
      var vo0 = s.d * s.vin, i = vo0 / s.r, v = vo0;
      var cycles = 600, keep = 3, ts = [], vsw = [], il = [], vout = [];
      var pin = 0, pout = 0, nAvg = 0, vsum = 0;
      for (var k = 0; k < cycles; k++) {
        for (var n = 0; n < M; n++) {
          var on = n < s.d * M, sw;
          if (on) sw = s.vin - i * s.ron;
          else if (s.sync || i > 0) sw = -i * s.ron;
          else { sw = v; }
          var di = (sw - v) / s.l, dv = (i - v / s.r) / s.c;
          var i2 = i + di * dt, v2 = v + dv * dt;
          if (!on && !s.sync && i > 0 && i2 < 0) i2 = 0;
          if (!on && !s.sync && i <= 0) i2 = 0;
          i = i2; v = v2;
          if (k >= cycles - keep) {
            ts.push((k - (cycles - keep)) * T + n * dt); vsw.push(sw); il.push(i); vout.push(v);
            if (on) pin += s.vin * i; pout += v * v / s.r; nAvg++; vsum += v;
          }
        }
      }
      return { ts: ts, vsw: vsw, il: il, vout: vout, eff: pout / Math.max(pin, 1e-12), vavg: vsum / nAvg };
    }
    function render() {
      var r = simulate();
      var ilmax = Math.max.apply(null, r.il), ilmin = Math.min.apply(null, r.il);
      var vmax = Math.max.apply(null, r.vout), vmin = Math.min.apply(null, r.vout);
      var dcm = !s.sync && ilmin <= 1e-6;
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16, tEnd = r.ts[r.ts.length - 1];
      var f1 = P.frame(c, { x: L, y: 10, w: w, h: 80 }, { xr: [0, tEnd], yr: [-0.5, s.vin * 1.1], ylabel: "VSW (V)", noxlabels: true, ny: 3 });
      P.trace(c, f1, r.ts, r.vsw, P.css("--ink-3"), 1.6);
      var pad = Math.max(0.05, (ilmax - ilmin) * 0.2);
      var f2 = P.frame(c, { x: L, y: 100, w: w, h: 95 }, { xr: [0, tEnd], yr: [Math.min(0, ilmin - pad), ilmax + pad], ylabel: "IL (A)", noxlabels: true, ny: 3 });
      P.hline(c, f2, 0, P.css("--ink-3"));
      P.trace(c, f2, r.ts, r.il, P.css("--analog"), 2.2);
      var vp = Math.max(1e-4, (vmax - vmin) * 0.25);
      var f3 = P.frame(c, { x: L, y: 205, w: w, h: 95 }, { xr: [0, tEnd], yr: [vmin - vp, vmax + vp], ylabel: "VOUT (V)", xlabel: "time (s), three switching cycles", ny: 3, yfmt: function (v) { return v.toFixed(4); }, ylabelGap: 52 });
      P.trace(c, f3, r.ts, r.vout, P.css("--digital"), 2.2);
      var io = r.vavg / s.r, dil = ilmax - ilmin;
      out.innerHTML = "<div class='readout'><span>V<sub>OUT</sub> = <b>" + r.vavg.toFixed(4) + " V</b> (D·V<sub>IN</sub> = " + (s.d * s.vin).toFixed(3) + ")</span><span>I<sub>OUT</sub> = <b>" + P.si(io, "A") + "</b></span>" +
        "<span>ΔI<sub>L</sub> = <b>" + P.si(dil, "A") + "</b></span><span>ΔV<sub>OUT</sub> = <b>" + P.si(vmax - vmin, "V") + "</b></span>" +
        "<span>mode <b>" + (dcm ? "DCM" : ilmin < 0 ? "CCM, negative current" : "CCM") + "</b></span><span>efficiency (R<sub>ON</sub> losses only) <b>" + (100 * Math.min(1, r.eff)).toFixed(1) + " %</b></span></div>" +
        "<p class='simnote'>" + (dcm ? "Discontinuous mode: the ripple is larger than twice the load current, so the diode stops conducting before the cycle ends and the switch node rings back to V<sub>OUT</sub> (here it sits there; real circuits ring with the parasitic capacitance). V<sub>OUT</sub> is no longer D·V<sub>IN</sub>: it rises towards V<sub>IN</sub> as the load gets lighter, so a feedback loop must lower D." :
          ilmin < 0 ? "Light load with a synchronous switch: the inductor current goes negative every cycle and flows back to the input. V<sub>OUT</sub> stays at D·V<sub>IN</sub>, but the circulating current costs efficiency. Switch to the diode version to see DCM." :
          "Continuous conduction: the inductor current never stops, so V<sub>OUT</sub> ≈ D·V<sub>IN</sub> (a little less because of R<sub>ON</sub>). ΔI<sub>L</sub> = (V<sub>IN</sub> − V<sub>OUT</sub>)D/(Lf) and ΔV<sub>OUT</sub> = ΔI<sub>L</sub>/(8Cf): a bigger L or a higher frequency cuts both.") + "</p>";
    }
    var ctl = el("div", { class: "controls" }, [
      UI.slider("VIN (V)", 1.8, 12, 0.1, s.vin, function (v) { return v.toFixed(1) + " V"; }, function (v) { s.vin = v; render(); }),
      UI.slider("duty D", 0.05, 0.95, 0.01, s.d, function (v) { return v.toFixed(2); }, function (v) { s.d = v; render(); }),
      P.logSlider("f", 100e3, 10e6, s.f, function (v) { return P.si(v, "Hz"); }, function (v) { s.f = v; render(); }),
      P.logSlider("L", 0.1e-6, 47e-6, s.l, function (v) { return P.si(v, "H"); }, function (v) { s.l = v; render(); }),
      P.logSlider("C", 1e-6, 100e-6, s.c, function (v) { return P.si(v, "F"); }, function (v) { s.c = v; render(); }),
      P.logSlider("RLOAD", 0.5, 200, s.r, function (v) { return P.si(v, "Ω"); }, function (v) { s.r = v; render(); })
    ]);
    var mode = UI.seg([["sync", "synchronous switch"], ["diode", "diode (async)"]], "sync", function (v) { s.sync = v === "sync"; render(); });
    root.appendChild(el("div", { class: "chips" }, [mode])); root.appendChild(cv); root.appendChild(ctl); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="ldo"]').forEach(ldo);
    document.querySelectorAll('[data-sim="buck"]').forEach(buck);
  });
})();
