/* A01 · Laplace: poles, zeros and what they do.
   H(s) = K·(s − z) / ((s − p1)(s − p2)), with K set so that H(0) = 1 (unity DC gain).
   Drag the poles (and the optional zero) on the s-plane. The step response is integrated
   with RK4 from the state-space form; |H(jω)| is evaluated directly. A frequency cursor
   draws the vectors from each pole and zero to jω: |H| = K·|zero vector| / (product of pole vectors). */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { mode: "pair", p: [-0.4, 1.2], r1: -0.5, r2: -2, zOn: false, z: -1.5, w0: 1.0 };
    var cv = el("canvas", { class: "plotcanvas splanecv", style: "height:360px" });
    var tr = el("canvas", { class: "plotcanvas", style: "height:175px" });
    var bo = el("canvas", { class: "plotcanvas", style: "height:175px" });
    var read = el("div", { class: "readout" });
    var SX = [-3.2, 1.2], SY = [-2.2, 2.2], f = null, drag = null;

    function poles() {
      return s.mode === "pair" ? [[s.p[0], s.p[1]], [s.p[0], -s.p[1]]] : [[s.r1, 0], [s.r2, 0]];
    }
    function coeffs() {
      var ps = poles(), a1 = -(ps[0][0] + ps[1][0]), a0 = ps[0][0] * ps[1][0] - ps[0][1] * ps[1][1]; // p1·p2 (real)
      if (s.mode === "pair") a0 = s.p[0] * s.p[0] + s.p[1] * s.p[1];
      var K = s.zOn ? a0 / (-s.z) : a0;
      return { a0: a0, a1: a1, b1: s.zOn ? K : 0, b0: s.zOn ? -K * s.z : K, K: K };
    }
    function Hjw(w, k) { // complex evaluation
      var num = s.zOn ? [k.b0, k.b1 * w] : [k.b0, 0];
      var den = [k.a0 - w * w, k.a1 * w];
      var d2 = den[0] * den[0] + den[1] * den[1];
      return [(num[0] * den[0] + num[1] * den[1]) / d2, (num[1] * den[0] - num[0] * den[1]) / d2];
    }
    function step(k, T, N) {
      var x1 = 0, x2 = 0, dt = T / N, ts = [], ys = [];
      function d(a, b) { return [b, -k.a0 * a - k.a1 * b + 1]; }
      for (var n = 0; n <= N; n++) {
        ts.push(n * dt); ys.push(k.b0 * x1 + k.b1 * x2);
        var q1 = d(x1, x2), q2 = d(x1 + q1[0] * dt / 2, x2 + q1[1] * dt / 2), q3 = d(x1 + q2[0] * dt / 2, x2 + q2[1] * dt / 2), q4 = d(x1 + q3[0] * dt, x2 + q3[1] * dt);
        x1 += dt / 6 * (q1[0] + 2 * q2[0] + 2 * q3[0] + q4[0]); x2 += dt / 6 * (q1[1] + 2 * q2[1] + 2 * q3[1] + q4[1]);
        if (!isFinite(x1) || Math.abs(x1) > 1e6) break;
      }
      return { ts: ts, ys: ys };
    }

    function render() {
      var ps = poles(), k = coeffs(), stable = ps.every(function (p) { return p[0] < 0; });
      // ---- s-plane
      var g = P.setup(cv), c = g.c, side = Math.min(g.W - 60, (g.H - 50) * (SX[1] - SX[0]) / (SY[1] - SY[0]));
      f = P.frame(c, { x: 46, y: 10, w: side, h: side * (SY[1] - SY[0]) / (SX[1] - SX[0]) }, { xr: SX, yr: SY, xlabel: "σ = Re(s)", ylabel: "jω = Im(s)", nx: 5, ny: 5, ylabelGap: 34 });
      c.save(); c.globalAlpha = 0.09; c.fillStyle = "#d64545"; c.fillRect(f.X(0), f.r.y, f.r.x + f.r.w - f.X(0), f.r.h);
      c.fillStyle = P.css("--ok"); c.fillRect(f.r.x, f.r.y, f.X(0) - f.r.x, f.r.h); c.restore();
      c.save(); c.strokeStyle = P.css("--ink-3"); c.lineWidth = 1.2; c.beginPath();
      c.moveTo(f.X(0), f.r.y); c.lineTo(f.X(0), f.r.y + f.r.h); c.moveTo(f.r.x, f.Y(0)); c.lineTo(f.r.x + f.r.w, f.Y(0)); c.stroke(); c.restore();
      P.label(c, f.X(0) + 6, f.r.y + 14, "unstable", "#d64545"); P.label(c, f.r.x + 6, f.r.y + 14, "stable (left half-plane)", P.css("--ok"));
      // vectors to the jω cursor
      var wy = f.Y(s.w0);
      c.save(); c.strokeStyle = P.css("--ink-3"); c.setLineDash([2, 3]);
      ps.forEach(function (p) { c.beginPath(); c.moveTo(f.X(p[0]), f.Y(p[1])); c.lineTo(f.X(0), wy); c.stroke(); });
      if (s.zOn) { c.strokeStyle = P.css("--digital"); c.beginPath(); c.moveTo(f.X(s.z), f.Y(0)); c.lineTo(f.X(0), wy); c.stroke(); }
      c.restore();
      P.dot(c, f, 0, s.w0, P.css("--ink"), 4); P.label(c, f.X(0) + 6, wy + 4, "jω = j" + s.w0.toFixed(2), P.css("--ink"));
      c.save(); c.strokeStyle = P.css("--analog"); c.lineWidth = 3;
      ps.forEach(function (p) { var x = f.X(p[0]), y = f.Y(p[1]); c.beginPath(); c.moveTo(x - 7, y - 7); c.lineTo(x + 7, y + 7); c.moveTo(x + 7, y - 7); c.lineTo(x - 7, y + 7); c.stroke(); });
      if (s.zOn) { c.strokeStyle = P.css("--digital"); c.beginPath(); c.arc(f.X(s.z), f.Y(0), 7, 0, 2 * Math.PI); c.stroke(); }
      c.restore();
      // ---- step response
      var slow = Math.min.apply(null, ps.map(function (p) { return Math.abs(p[0]); })), T;
      T = stable ? Math.min(60, Math.max(6, 6 / slow)) : 10;
      if (s.mode === "pair" && Math.abs(s.p[1]) > 0.01) T = Math.min(T, Math.max(6, 12 * 2 * Math.PI / Math.abs(s.p[1])));
      var r = step(k, T, 3000);
      var ymax = Math.max(1.3, Math.min(3, Math.max.apply(null, r.ys) + 0.1)), ymin = Math.max(-2, Math.min(-0.2, Math.min.apply(null, r.ys) - 0.1));
      var g2 = P.setup(tr), c2 = g2.c, f2 = P.frame(c2, { x: 50, y: 10, w: g2.W - 62, h: g2.H - 46 }, { xr: [0, T], yr: [ymin, ymax], xlabel: "time (s), normalised", ylabel: "step", ny: 4, xfmt: function (v) { return v.toFixed(0); }, yfmt: function (v) { return v.toFixed(1); } });
      P.hline(c2, f2, 1, P.css("--ink-3"));
      if (stable) {
        var env = r.ts.map(function (t) { return Math.exp(-slow * t); });
        if (s.mode === "pair" && !s.zOn) { P.trace(c2, f2, r.ts, env.map(function (e) { return 1 + e * Math.sqrt(1 + Math.pow(s.p[0] / s.p[1], 2)); }), P.css("--line"), 1, [3, 3]); }
      }
      P.trace(c2, f2, r.ts, r.ys, P.css("--analog"), 2.4);
      if (!stable) P.label(c2, f2.r.x + 8, f2.r.y + 16, "pole in the right half-plane: the response grows without bound", "#d64545");
      // ---- |H(jω)|
      var ws = P.logspace(0.01, 100, 300), mags = ws.map(function (w) { var h = Hjw(w, k); return 10 * Math.log10(h[0] * h[0] + h[1] * h[1]); });
      var top = Math.max(10, Math.ceil(Math.max.apply(null, mags) / 10) * 10);
      var g3 = P.setup(bo), c3 = g3.c, f3 = P.frame(c3, { x: 50, y: 10, w: g3.W - 62, h: g3.H - 46 }, { xr: [0.01, 100], yr: [-60, top], xlog: true, xlabel: "ω (rad/s), normalised", ylabel: "|H| dB", ny: 4 });
      P.trace(c3, f3, ws, mags, P.css("--digital"), 2.2);
      var h0 = Hjw(s.w0, k), m0 = 10 * Math.log10(h0[0] * h0[0] + h0[1] * h0[1]);
      P.vline(c3, f3, s.w0, P.css("--ink-3")); P.dot(c3, f3, s.w0, m0, P.css("--ink"), 4);

      var wn = Math.sqrt(Math.abs(k.a0)), zeta = k.a1 / (2 * wn);
      var lens = ps.map(function (p) { return Math.hypot(0 - p[0], s.w0 - p[1]); });
      var lz = s.zOn ? Math.hypot(s.z, s.w0) : 1;
      read.innerHTML =
        '<span><span class="case ' + (stable ? "ok" : "bad") + '">' + (stable ? "Stable" : "Unstable") + "</span></span>" +
        "<span>H(s) = <b>" + (s.zOn ? P.si(k.K, "", 3) + "(s " + (s.z < 0 ? "+ " : "− ") + Math.abs(s.z).toFixed(2) + ")" : P.si(k.K, "", 3)) + " / (s² " + (k.a1 >= 0 ? "+ " : "− ") + Math.abs(k.a1).toFixed(2) + "s + " + k.a0.toFixed(2) + ")</b></span>" +
        (k.a0 > 0 ? "<span>ω<sub>n</sub> <b>" + wn.toFixed(2) + "</b></span><span>ζ <b>" + zeta.toFixed(2) + "</b></span>" : "") +
        "<span>|H(j" + s.w0.toFixed(2) + ")| = K·" + (s.zOn ? lz.toFixed(2) : "1") + " / (" + lens[0].toFixed(2) + "·" + lens[1].toFixed(2) + ") <b>" + m0.toFixed(1) + " dB</b></span>";
    }

    function hit(e) {
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, bd = 18;
      var cands = s.mode === "pair" ? [["p", s.p[0], s.p[1]], ["pm", s.p[0], -s.p[1]]] : [["r1", s.r1, 0], ["r2", s.r2, 0]];
      if (s.zOn) cands.push(["z", s.z, 0]);
      cands.push(["w", 0, s.w0]);
      cands.forEach(function (h) { var d = Math.hypot(f.X(h[1]) - x, f.Y(h[2]) - y); if (d < bd) { bd = d; best = h[0]; } });
      return best;
    }
    function toS(e) {
      var b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      var sg = SX[0] + (x - f.r.x) / f.r.w * (SX[1] - SX[0]), w = SY[1] - (y - f.r.y) / f.r.h * (SY[1] - SY[0]);
      return [Math.max(SX[0], Math.min(SX[1], sg)), Math.max(SY[0], Math.min(SY[1], w))];
    }
    function nz(v) { return Math.abs(v) < 0.05 ? (v < 0 ? -0.05 : 0.05) : v; }
    cv.addEventListener("pointerdown", function (e) { drag = hit(e); if (drag) { cv.setPointerCapture(e.pointerId); e.preventDefault(); } });
    cv.addEventListener("pointermove", function (e) {
      if (!drag) { cv.style.cursor = hit(e) ? "grab" : "crosshair"; return; }
      var q = toS(e);
      if (drag === "p" || drag === "pm") { s.p = [nz(q[0]), Math.max(0, Math.abs(q[1]))]; if (s.p[0] === 0 && s.p[1] < 0.05) s.p[1] = 0.05; }
      else if (drag === "r1") s.r1 = nz(q[0]); else if (drag === "r2") s.r2 = nz(q[0]);
      else if (drag === "z") s.z = nz(q[0]);
      else if (drag === "w") { s.w0 = Math.max(0.01, Math.abs(q[1])); wSl.input.value = s.w0; wSl.refresh(); }
      render();
    });
    cv.addEventListener("pointerup", function () { drag = null; });

    var wSl = UI.slider("Test frequency ω (cursor on the jω axis)", 0.01, 2.2, 0.01, s.w0, function (x) { return x.toFixed(2) + " rad/s"; }, function (x) { s.w0 = x; render(); });
    function preset(name, fn) { return el("button", { type: "button", class: "btn small", text: name, onclick: function () { fn(); modeSeg.querySelectorAll("button").forEach(function (b, i) { b.setAttribute("aria-pressed", String((i === 0) === (s.mode === "pair"))); }); zBox.checked = s.zOn; render(); } }); }
    var modeSeg = UI.seg([["pair", "Complex pole pair"], ["real", "Two real poles"]], "pair", function (m) { s.mode = m; render(); });
    var zBox = el("input", { type: "checkbox", onchange: function (e) { s.zOn = e.target.checked; render(); } });
    root.appendChild(el("div", { class: "simbar" }, [modeSeg, el("label", {}, [zBox, " Add a zero"])]));
    root.appendChild(el("div", { class: "btnrow" }, [
      el("span", { class: "inlab", text: "Presets:" }),
      preset("ζ = 0.1 ringing", function () { s.mode = "pair"; s.p = [-0.1, 0.995]; s.zOn = false; }),
      preset("ζ = 0.707", function () { s.mode = "pair"; s.p = [-0.707, 0.707]; s.zOn = false; }),
      preset("Two real poles", function () { s.mode = "real"; s.r1 = -0.4; s.r2 = -2.5; s.zOn = false; }),
      preset("LHP zero (faster, overshoot)", function () { s.mode = "pair"; s.p = [-0.6, 0.6]; s.zOn = true; s.z = -0.4; }),
      preset("RHP zero (undershoot)", function () { s.mode = "real"; s.r1 = -0.8; s.r2 = -1.6; s.zOn = true; s.z = 0.8; }),
      preset("Unstable", function () { s.mode = "pair"; s.p = [0.1, 1.0]; s.zOn = false; })
    ]));
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,440px) minmax(0,1fr)" }, [cv, el("div", {}, [tr, bo])]));
    root.appendChild(el("div", { class: "controls" }, [wSl]));
    root.appendChild(read);
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="splane"]').forEach(init);
  });
})();
