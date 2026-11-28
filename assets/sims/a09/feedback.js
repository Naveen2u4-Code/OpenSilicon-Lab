/* A09 · Feedback and stability.
   A1(s) = A0 / ((1 + s/wp1)(1 + s/wp2)(1 + s/wp3)), feedback factor K.
   Left: Bode plot of the loop gain K·A1 with the unity-gain frequency and phase margin.
   Right: the closed-loop step response, integrated numerically (RK4) from the same model. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { a0: 1000, k: 0.1, f1: 1e3, f2: 1e6, f3: 1e9 };
    var cvB = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var cvS = el("canvas", { class: "plotcanvas", style: "height:220px" });
    var out = el("div");

    function loop(f) {
      var m = s.k * s.a0, ph = 0;
      [s.f1, s.f2, s.f3].forEach(function (p) { m /= Math.sqrt(1 + (f / p) * (f / p)); ph -= Math.atan(f / p); });
      return { db: 20 * Math.log10(m), ph: ph * 180 / Math.PI };
    }
    function unity() {
      if (s.k * s.a0 <= 1) return null;
      var lo = 1e-3, hi = 1e13;
      for (var i = 0; i < 200; i++) { var mid = Math.sqrt(lo * hi); if (loop(mid).db > 0) lo = mid; else hi = mid; }
      return Math.sqrt(lo * hi);
    }
    function phase180() {
      var lo = 1e-3, hi = 1e13;
      if (loop(hi).ph > -180) return null;
      for (var i = 0; i < 200; i++) { var mid = Math.sqrt(lo * hi); if (loop(mid).ph > -180) lo = mid; else hi = mid; }
      return Math.sqrt(lo * hi);
    }
    function step(tEnd) {
      var w = [s.f1, s.f2, s.f3].map(function (f) { return 2 * Math.PI * f; });
      var dt = Math.min(0.1 / Math.max.apply(null, w), tEnd / 400), N = Math.min(400000, Math.ceil(tEnd / dt));
      dt = tEnd / N;
      // a pole so fast that the time step cannot resolve it has no visible effect: cap it to keep RK4 stable
      w = w.map(function (v) { return Math.min(v, 2 / dt); });
      var x = [0, 0, 0], ts = [], ys = [], every = Math.max(1, Math.floor(N / 800));
      function d(x) { var e = 1 - s.k * x[2]; return [w[0] * (s.a0 * e - x[0]), w[1] * (x[0] - x[1]), w[2] * (x[1] - x[2])]; }
      for (var n = 0; n <= N; n++) {
        if (n % every === 0) { ts.push(n * dt); ys.push(x[2]); }
        if (!isFinite(x[2]) || Math.abs(x[2]) > 1e6) break;
        var k1 = d(x), k2 = d(x.map(function (v, i) { return v + 0.5 * dt * k1[i]; })),
            k3 = d(x.map(function (v, i) { return v + 0.5 * dt * k2[i]; })), k4 = d(x.map(function (v, i) { return v + dt * k3[i]; }));
        x = x.map(function (v, i) { return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); });
      }
      return { ts: ts, ys: ys };
    }

    function render() {
      var fu = unity(), f180 = phase180(), pm = fu ? 180 + loop(fu).ph : null;
      var fs = P.logspace(1, 1e10, 500);
      var g = P.setup(cvB), c = g.c, L = 60, w = (g.W - L - 70);
      var fm = P.frame(c, { x: L, y: 10, w: w, h: 130 }, { xr: [1, 1e10], yr: [-80, 80], xlog: true, ylabel: "|KA| dB", noxlabels: true, yticks: [-80, -40, 0, 40, 80] });
      P.hline(c, fm, 0, P.css("--ink-3"));
      P.trace(c, fm, fs, fs.map(function (f) { return loop(f).db; }), P.css("--analog"), 2.4);
      var fp = P.frame(c, { x: L, y: 150, w: w, h: 120 }, { xr: [1, 1e10], yr: [-270, 0], xlog: true, ylabel: "∠KA °", xlabel: "frequency (Hz)", yticks: [-270, -180, -90, 0] });
      P.hline(c, fp, -180, "#d64545");
      P.trace(c, fp, fs, fs.map(function (f) { return loop(f).ph; }), P.css("--digital"), 2.4);
      if (fu) { P.vline(c, fm, fu, P.css("--ok")); P.vline(c, fp, fu, P.css("--ok")); P.dot(c, fp, fu, loop(fu).ph, P.css("--ok")); }

      var acl = s.a0 / (1 + s.k * s.a0), bwHint = s.f1 * (1 + s.k * s.a0);
      var tEnd = 8 / (2 * Math.PI * Math.min(fu || bwHint, s.f2 * 10)), st = step(tEnd);
      var gs = P.setup(cvS), cs = gs.c, ws = gs.W - L - 16;
      var ymax = Math.max(1.3 / s.k, Math.min(4 / s.k, Math.max.apply(null, st.ys.filter(isFinite)) * 1.1));
      var fsr = P.frame(cs, { x: L, y: 10, w: ws, h: 175 }, { xr: [0, tEnd], yr: [0, ymax], xlabel: "time (s)", ylabel: "y(t)" });
      P.hline(cs, fsr, acl, P.css("--ink-3"));
      P.trace(cs, fsr, st.ts, st.ys, P.css("--analog"), 2.2);
      var peak = Math.max.apply(null, st.ys.filter(isFinite)), over = 100 * (peak - acl) / acl;
      var stable = pm !== null && pm > 0 && st.ys.length > 50 && isFinite(st.ys[st.ys.length - 1]);
      out.innerHTML = "<div class='readout'><span>loop gain KA<sub>0</sub> = <b>" + (s.k * s.a0).toFixed(1) + "</b></span><span>closed-loop gain A<sub>0</sub>/(1 + KA<sub>0</sub>) = <b>" + acl.toFixed(3) + "</b> (ideal 1/K = " + (1 / s.k).toFixed(2) + ")</span>" +
        "<span>f<sub>u</sub> = <b>" + (fu ? P.si(fu, "Hz") : "–") + "</b></span><span>PM = <b style='color:" + (pm > 45 ? "var(--ok)" : pm > 0 ? "var(--warn)" : "#c03535") + "'>" + (pm !== null ? pm.toFixed(1) + "°" : "–") + "</b></span><span>step overshoot <b>" + (isFinite(over) && stable ? Math.max(0, over).toFixed(1) + " %" : "unstable") + "</b></span></div>" +
        "<p class='simnote'>" + (pm === null ? "The loop gain never reaches 1: feedback has little effect." :
          pm <= 0 ? "<b>Unstable:</b> at the frequency where |KA| = 1 the phase is already past −180°, so the fed-back signal adds to the input (Barkhausen). The step response grows. Lower K, or move the non-dominant poles out, or push the first pole down (compensation)." :
          pm < 45 ? "Stable but poorly damped: a small phase margin gives ringing and overshoot. About 60° is the usual target for a well-behaved step." :
          "Well behaved. Bode's rules: each pole adds −45° of phase at its own frequency and −90° well beyond it. With the crossover well below the second pole, the first pole has used up about 90° and the others only a little, so plenty of margin is left.") + "</p>";
    }

    var ctl = el("div", { class: "controls" }, [
      P.logSlider("A0", 10, 1e5, s.a0, function (v) { return P.si(v, ""); }, function (v) { s.a0 = v; render(); }),
      P.logSlider("K (feedback factor)", 1e-3, 1, s.k, function (v) { return v.toPrecision(3); }, function (v) { s.k = v; render(); }),
      P.logSlider("fp1", 10, 1e6, s.f1, function (v) { return P.si(v, "Hz"); }, function (v) { s.f1 = v; render(); }),
      P.logSlider("fp2", 1e3, 1e9, s.f2, function (v) { return P.si(v, "Hz"); }, function (v) { s.f2 = v; render(); }),
      P.logSlider("fp3", 1e4, 1e10, s.f3, function (v) { return P.si(v, "Hz"); }, function (v) { s.f3 = v; render(); })
    ]);
    var chips = el("div", { class: "chips" });
    [["Lab: PM 84.9°", { a0: 1000, k: 0.1, f1: 1e3, f2: 1e6, f3: 1e9 }], ["Unity-gain buffer (K = 1)", { a0: 1000, k: 1, f1: 1e3, f2: 1e6, f3: 1e9 }], ["Close poles: ringing", { a0: 1e4, k: 1, f1: 1e3, f2: 3e6, f3: 2e7 }], ["Unstable", { a0: 1e4, k: 1, f1: 1e4, f2: 1e6, f3: 3e6 }]].forEach(function (p) {
      chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () {
        Object.keys(p[1]).forEach(function (k) { s[k] = p[1][k]; });
        var sl = ctl.querySelectorAll("label"); [s.a0, s.k, s.f1, s.f2, s.f3].forEach(function (v, i) { sl[i].setValue(v); });
        render();
      } }));
    });
    root.appendChild(chips);
    root.appendChild(cvB);
    root.appendChild(cvS);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="feedback"]').forEach(init);
  });
})();
