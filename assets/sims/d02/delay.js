/* D02 · Propagation delay.
   (1) Transient: one inverter driving FO copies of itself + wire load. The output node
       obeys C_L·dVout/dt = Ip − In, integrated with RK2 (0.1 ps step).
   (2) Ring oscillator: N inverters in a loop, integrated live. */
(function () {
  "use strict";
  var el = UI.el, css = Wave.css;
  var CG = MOS.DEFAULTS.cgPerUm, CD = MOS.DEFAULTS.cdPerUm;

  function canvasCtx(cv) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.font = "12px " + css("--mono"); return { c: c, W: W, H: H };
  }
  function cross(t, v, level, rising, from) { // first crossing time after index `from`
    for (var i = Math.max(1, from || 1); i < v.length; i++) {
      if (rising ? (v[i - 1] < level && v[i] >= level) : (v[i - 1] > level && v[i] <= level)) {
        return t[i - 1] + (level - v[i - 1]) / (v[i] - v[i - 1]) * (t[i] - t[i - 1]);
      }
    }
    return null;
  }

  /* ---------------- transient ---------------- */
  function transient(box) {
    var s = { vdd: 1.8, wn: 1, ratio: 2, fo: 4, cw: 0, slew: 40 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:330px" });
    var read = el("div", { class: "readout" });

    function run() {
      var n = MOS.device("n", s.wn, 0.15), p = MOS.device("p", s.wn * s.ratio, 0.15);
      var w = s.wn * (1 + s.ratio), cin = CG * w, cself = CD * w, CL = cself + s.fo * cin + s.cw * 1e-15;
      var ion = MOS.ids(s.vdd, s.vdd, n), tau = CL * s.vdd / ion;
      var half = Math.max(150e-12, 6 * tau + s.slew * 1e-12), t0 = 40e-12, tr = s.slew * 1e-12;
      var T = t0 + 2 * half, dt = Math.max(0.05e-12, T / 12000);
      function vin(t) {
        if (t < t0) return 0;
        if (t < t0 + tr) return s.vdd * (t - t0) / tr;
        if (t < t0 + half) return s.vdd;
        if (t < t0 + half + tr) return s.vdd * (1 - (t - t0 - half) / tr);
        return 0;
      }
      function f(t, v) { return MOS.invCurrent(vin(t), v, s.vdd, n, p) / CL; }
      var ts = [], vi = [], vo = [], ip = [], inn = [], v = s.vdd, E = 0, every = Math.max(1, Math.round(T / dt / 1500));
      for (var k = 0, t = 0; t <= T; k++, t += dt) {
        var k1 = f(t, v), k2 = f(t + dt / 2, v + k1 * dt / 2);
        var ipp = MOS.ids(s.vdd - vin(t), s.vdd - v, p);
        E += ipp * s.vdd * dt;
        if (k % every === 0) { ts.push(t); vi.push(vin(t)); vo.push(v); ip.push(ipp); inn.push(MOS.ids(vin(t), v, n)); }
        v += k2 * dt;
      }
      var h = s.vdd / 2;
      var tinR = cross(ts, vi, h, true), toutF = cross(ts, vo, h, false);
      var tinF = cross(ts, vi, h, false, ts.length / 2), toutR = cross(ts, vo, h, true, ts.length / 2);
      var tphl = tinR !== null && toutF !== null ? toutF - tinR : null;
      var tplh = tinF !== null && toutR !== null ? toutR - tinF : null;
      var tf = diff(cross(ts, vo, 0.9 * s.vdd, false), cross(ts, vo, 0.1 * s.vdd, false));
      var trr = diff(cross(ts, vo, 0.1 * s.vdd, true, ts.length / 2), cross(ts, vo, 0.9 * s.vdd, true, ts.length / 2));
      function diff(a, b) { return a !== null && b !== null ? b - a : null; }

      // draw
      var g = canvasCtx(cv), c = g.c, W = g.W, L = 56, R = 14, T1 = 12, ph1 = 180, T2 = 222, ph2 = 70, pw = W - L - R;
      var X = function (t) { return L + t / T * pw; };
      var ink = css("--ink-2"), line = css("--line");
      c.strokeStyle = line; c.fillStyle = ink;
      var step = niceStep(T * 1e12 / 8);
      for (var tt = 0; tt <= T * 1e12; tt += step) {
        c.beginPath(); c.moveTo(X(tt * 1e-12), T1); c.lineTo(X(tt * 1e-12), T2 + ph2); c.stroke();
        c.textAlign = "center"; c.fillText(tt.toFixed(0), X(tt * 1e-12), T2 + ph2 + 14);
      }
      c.fillText("time (ps)", L + pw / 2, T2 + ph2 + 28);
      var Yv = function (x) { return T1 + ph1 - x / s.vdd * ph1; };
      c.textAlign = "right"; c.fillText(s.vdd.toFixed(1) + "V", L - 6, Yv(s.vdd) + 4); c.fillText("0", L - 6, Yv(0) + 4);
      c.fillText(h.toFixed(2), L - 6, Yv(h) + 4);
      c.setLineDash([3, 4]); c.strokeStyle = ink; c.beginPath(); c.moveTo(L, Yv(h)); c.lineTo(L + pw, Yv(h)); c.stroke(); c.setLineDash([]);
      trace(vi, Yv, css("--analog")); trace(vo, Yv, css("--digital"));
      var imax = Math.max.apply(null, ip.concat(inn)) || 1;
      var Yi = function (x) { return T2 + ph2 - x / imax * ph2; };
      c.fillStyle = ink; c.textAlign = "right"; c.fillText((imax * 1e6).toFixed(0) + "µA", L - 6, Yi(imax) + 4); c.fillText("0", L - 6, Yi(0) + 4);
      trace(ip, Yi, css("--ok")); trace(inn, Yi, "#d64545");
      c.textAlign = "left"; c.fillStyle = css("--analog"); c.fillText("Vin", L + 6, T1 + 12);
      c.fillStyle = css("--digital"); c.fillText("Vout", L + 40, T1 + 12);
      c.fillStyle = css("--ok"); c.fillText("I(PMOS) from VDD", L + 6, T2 - 4);
      c.fillStyle = "#d64545"; c.fillText("I(NMOS) to GND", L + 150, T2 - 4);
      [[tinR, toutF], [tinF, toutR]].forEach(function (pr) {
        if (pr[0] === null || pr[1] === null) return;
        c.strokeStyle = css("--warn"); c.lineWidth = 2;
        c.beginPath(); c.moveTo(X(pr[0]), Yv(h)); c.lineTo(X(pr[1]), Yv(h)); c.stroke(); c.lineWidth = 1;
        c.fillStyle = css("--warn"); c.textAlign = "center"; c.fillText(((pr[1] - pr[0]) * 1e12).toFixed(1) + " ps", (X(pr[0]) + X(pr[1])) / 2, Yv(h) - 8);
      });
      function trace(arr, Y, col) {
        c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
        arr.forEach(function (y, i) { if (i) c.lineTo(X(ts[i]), Y(y)); else c.moveTo(X(ts[i]), Y(y)); });
        c.stroke(); c.lineWidth = 1;
      }
      function ps(x) { return x === null ? "–" : (x * 1e12).toFixed(1) + " ps"; }
      var ecv = CL * s.vdd * s.vdd;
      read.innerHTML =
        "<span>C<sub>L</sub> <b>" + (CL * 1e15).toFixed(1) + " fF</b></span>" +
        "<span>t<sub>pHL</sub> <b>" + ps(tphl) + "</b></span><span>t<sub>pLH</sub> <b>" + ps(tplh) + "</b></span>" +
        "<span>t<sub>p</sub> <b>" + ps(tphl !== null && tplh !== null ? (tphl + tplh) / 2 : null) + "</b></span>" +
        "<span>t<sub>f</sub> <b>" + ps(tf) + "</b></span><span>t<sub>r</sub> <b>" + ps(trr) + "</b></span>" +
        "<span>Energy from VDD per cycle <b>" + (E * 1e15).toFixed(1) + " fJ</b> (C<sub>L</sub>V<sub>DD</sub>² = " + (ecv * 1e15).toFixed(1) + " fJ; the excess is short-circuit)</span>";
    }
    function niceStep(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), m = x / e; return (m < 2 ? 2 : m < 5 ? 5 : 10) * e; }

    var fv = function (v) { return v.toFixed(2) + " V"; };
    box.appendChild(cv);
    box.appendChild(el("div", { class: "controls" }, [
      UI.slider("VDD", 1.0, 1.95, 0.05, s.vdd, fv, function (v) { s.vdd = v; run(); }),
      UI.slider("NMOS width Wn", 0.42, 5, 0.01, s.wn, function (v) { return v.toFixed(2) + " µm"; }, function (v) { s.wn = v; run(); }),
      UI.slider("Wp / Wn", 0.5, 4, 0.1, s.ratio, function (v) { return v.toFixed(1); }, function (v) { s.ratio = v; run(); }),
      UI.slider("Fan-out (copies driven)", 0, 16, 1, s.fo, function (v) { return "FO" + v; }, function (v) { s.fo = v; run(); }),
      UI.slider("Extra wire load", 0, 100, 1, s.cw, function (v) { return v + " fF"; }, function (v) { s.cw = v; run(); }),
      UI.slider("Input slew (0–100%)", 5, 300, 5, s.slew, function (v) { return v + " ps"; }, function (v) { s.slew = v; run(); })
    ]));
    box.appendChild(read);
    box.appendChild(el("p", { class: "simnote", html: "Things to try: (1) double <b>Wn</b> with FO4 fixed, and the delay hardly changes, because the load (copies of the same, bigger gate) doubles too. (2) Raise <b>Extra wire load</b>, and only then does a wider driver help. (3) Make the input slew slow, and both the delay and the short-circuit energy grow." }));
    box.run = run;
    window.addEventListener("resize", function () { if (!box.hidden) run(); });
    run();
  }

  /* ---------------- ring oscillator ---------------- */
  function ring(box) {
    var s = { N: 5, vdd: 1.8, cw: 0, speed: 1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:260px" });
    var read = el("div", { class: "readout" });
    var V, t, hist, rises, n, p, C, loop = null, running = true;

    function reset() {
      n = MOS.device("n", 1, 0.15); p = MOS.device("p", 2, 0.15);
      C = CD * 3 + CG * 3 + s.cw * 1e-15;
      V = []; for (var i = 0; i < s.N; i++) V.push(i % 2 ? s.vdd : 0);
      V[0] = s.vdd * 0.45;
      t = 0; hist = []; rises = [];
    }
    function deriv(v) {
      var d = [];
      for (var i = 0; i < s.N; i++) d.push(MOS.invCurrent(v[(i + s.N - 1) % s.N], v[i], s.vdd, n, p) / C);
      return d;
    }
    function advance(span) {
      var dt = 0.1e-12, steps = Math.round(span / dt);
      for (var k = 0; k < steps; k++) {
        var k1 = deriv(V), mid = V.map(function (x, i) { return x + k1[i] * dt / 2; }), k2 = deriv(mid);
        var old0 = V[0];
        for (var i = 0; i < s.N; i++) V[i] += k2[i] * dt;
        t += dt;
        if (old0 < s.vdd / 2 && V[0] >= s.vdd / 2) { rises.push(t); if (rises.length > 8) rises.shift(); }
        if (k % 5 === 0) hist.push({ t: t, v: V.slice() });
      }
    }
    function period() {
      if (rises.length < 3) return null;
      return (rises[rises.length - 1] - rises[1]) / (rises.length - 2);
    }
    function draw() {
      var P = period(), win = P ? 3 * P : 2 * s.N * 80e-12;
      while (hist.length && hist[0].t < t - win) hist.shift();
      var g = canvasCtx(cv), c = g.c, W = g.W, H = g.H, L = 54, R = 10;
      var rowH = (H - 20) / s.N;
      var X = function (tt) { return L + (tt - (t - win)) / win * (W - L - R); };
      for (var i = 0; i < s.N; i++) {
        var y0 = 10 + i * rowH, Y = function (v) { return y0 + rowH - 4 - v / s.vdd * (rowH - 8); };
        c.fillStyle = css("--ink-2"); c.textAlign = "right"; c.fillText("node " + i, L - 6, y0 + rowH / 2 + 4);
        c.strokeStyle = css("--line"); c.beginPath(); c.moveTo(L, Y(0)); c.lineTo(W - R, Y(0)); c.stroke();
        c.strokeStyle = i === 0 ? css("--analog") : css("--digital"); c.lineWidth = 1.8; c.beginPath();
        hist.forEach(function (h, k) { var x = X(h.t), y = Y(h.v[i]); if (k) c.lineTo(x, y); else c.moveTo(x, y); });
        c.stroke(); c.lineWidth = 1;
      }
      var f = P ? 1 / P : null;
      read.innerHTML = P
        ? "<span>Period <b>" + (P * 1e12).toFixed(1) + " ps</b></span><span>f <b>" + (f / 1e9).toFixed(2) + " GHz</b></span>" +
          "<span>t<sub>p</sub> = T/(2N) <b>" + (P / (2 * s.N) * 1e12).toFixed(1) + " ps</b> per stage</span>"
        : "<span>Starting up… (the loop has no stable state, so any noise grows into an oscillation)</span>";
    }
    function play() { if (!loop && running) loop = setInterval(function () { advance(s.speed * 6e-12); draw(); }, 30); }
    function stop() { clearInterval(loop); loop = null; }
    box.start = play; box.stop = stop;
    UI.onVisible(box, function (vis) { if (vis && !box.hidden) play(); else stop(); });

    box.appendChild(el("div", { class: "simbar" }, [
      UI.seg([[3, "3 stages"], [5, "5"], [7, "7"], [11, "11"]], 5, function (v) { s.N = v; reset(); }),
      el("button", { type: "button", class: "btn small", text: "Pause", onclick: function (e) { running = !running; e.target.textContent = running ? "Pause" : "Run"; if (running) play(); else stop(); } })
    ]));
    box.appendChild(cv);
    box.appendChild(el("div", { class: "controls" }, [
      UI.slider("VDD", 0.9, 1.95, 0.05, s.vdd, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vdd = v; reset(); }),
      UI.slider("Wire load per stage", 0, 30, 1, s.cw, function (v) { return v + " fF"; }, function (v) { s.cw = v; reset(); }),
      UI.slider("Animation speed", 0.25, 4, 0.25, s.speed, function (v) { return v + "×"; }, function (v) { s.speed = v; })
    ]));
    box.appendChild(read);
    box.appendChild(el("p", { class: "simnote", html: "An odd number of inverters in a loop has no stable state, so it oscillates with <math><mi>f</mi><mo>=</mo><mfrac><mrow><mn>1</mn></mrow><mrow><mn>2</mn><mi>N</mi><msub><mi>t</mi><mi>p</mi></msub></mrow></mfrac></math>. Foundries put ring oscillators on every wafer to measure gate delay. Lower V<sub>DD</sub> and watch the frequency drop: this is the basis of voltage–frequency scaling." }));
    reset(); advance(200e-12); draw();
  }

  function init(root) {
    var bodies = {};
    var tabs = UI.seg([["tr", "Inverter transient"], ["ring", "Ring oscillator"]], "tr", function (v) {
      bodies.tr.hidden = v !== "tr"; bodies.ring.hidden = v !== "ring";
      if (v === "tr") { bodies.ring.stop(); bodies.tr.run(); } else bodies.ring.start();
    });
    root.appendChild(el("div", { class: "simbar" }, [tabs]));
    bodies.tr = el("div", { class: "subsim" }); bodies.ring = el("div", { class: "subsim" });
    root.appendChild(bodies.tr); root.appendChild(bodies.ring);
    transient(bodies.tr);
    bodies.ring.hidden = true;
    ring(bodies.ring);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="delay"]').forEach(init);
  });
})();
