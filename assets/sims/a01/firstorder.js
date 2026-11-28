/* A01 · First-order RC and RL circuits.
   The state (capacitor voltage or inductor current) is advanced with the exact solution
   for a constant input over each step: x(t+dt) = x_final + (x - x_final)·e^(−dt/τ),
   so the curves are the textbook exponentials, not an approximation of them. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = Ckt;

  function init(root) {
    var s = { ckt: "rc", out: "lp", input: "step", r: 1000, c: 1e-9, l: 1e-3, width: 3, per: 4 };
    var sch = el("div", { class: "cktpanel" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:400px" });
    var read = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });

    function tau() { return s.ckt === "rc" ? s.r * s.c : s.l / s.r; }

    function drawSch() {
      var b = "", rc = s.ckt === "rc";
      b += C.vsrc(40, 50, 170) + C.text(62, 116, "v_in", "t", "start");
      var lpOut = s.out === "lp";
      if (rc) {
        // series R then C to ground; low-pass = across C, high-pass = across R
        b += C.wire([[40, 50], [80, 50]]) + C.res(80, 50, 190, 50, "R " + P.si(s.r, "Ω"), lpOut ? "" : "hot");
        b += C.wire([[190, 50], [250, 50]]) + C.cap(250, 50, 250, 170, "C " + P.si(s.c, "F"), lpOut ? "hot" : "", 1);
      } else {
        b += C.wire([[40, 50], [80, 50]]) + C.ind(80, 50, 190, 50, "L " + P.si(s.l, "H"), lpOut ? "" : "hot");
        b += C.wire([[190, 50], [250, 50]]) + C.res(250, 50, 250, 170, "R " + P.si(s.r, "Ω"), lpOut ? "hot" : "", 1);
      }
      b += C.wire([[40, 170], [250, 170]]) + C.gnd(145, 172) + C.node(250, 50);
      b += C.arrow(215, 50, "r", "i", "", 1);
      b += C.text(150, 212, "output = voltage across the orange part", "t");
      sch.innerHTML = C.svg(330, 222, b);
    }

    function simulate() {
      var T0 = tau(), tEnd, vin;
      if (s.input === "step") { tEnd = 6 * T0; vin = function () { return 1; }; }
      else if (s.input === "pulse") { var w = s.width * T0; tEnd = w + 6 * T0; vin = function (t) { return t < w ? 1 : 0; }; }
      else { var per = s.per * T0; tEnd = Math.max(4 * per, 8 * T0); vin = function (t) { return (t % per) < per / 2 ? 1 : 0; }; }
      var N = 2400, dt = tEnd / N, k = Math.exp(-dt / T0), x = 0; // x = vC (RC) or R·iL (RL): same equation
      var ts = [], vi = [], vo = [], cur = [];
      for (var n = 0; n <= N; n++) {
        var t = n * dt, u = vin(t + dt * 1e-6);
        var lp = x, hp = u - x;
        ts.push(t); vi.push(u); vo.push(s.out === "lp" ? lp : hp);
        cur.push(s.ckt === "rc" ? (u - x) / s.r : x / s.r);
        x = u + (x - u) * k;
      }
      return { ts: ts, vi: vi, vo: vo, cur: cur, tEnd: tEnd, T0: T0 };
    }

    function render() {
      drawSch();
      var d = simulate(), T0 = d.T0;
      var g = P.setup(cv), c = g.c, L = 66, R = 16, w = g.W - L - R;
      var an = P.css("--analog"), ink3 = P.css("--ink-3"), ok = P.css("--ok"), wn = P.css("--warn"), ink = P.css("--ink");
      var ymin = s.out === "hp" ? -1.1 : -0.05;
      var f1 = P.frame(c, { x: L, y: 14, w: w, h: 230 }, { xr: [0, d.tEnd], yr: [ymin, 1.15], xlabel: "", ylabel: "voltage (V)", noxlabels: true });
      P.trace(c, f1, d.ts, d.vi, ink3, 1.6);
      P.trace(c, f1, d.ts, d.vo, an, 2.6);
      if (s.input === "step") {
        var hit = s.out === "lp" ? 1 - Math.exp(-1) : Math.exp(-1);
        P.vline(c, f1, T0, wn); P.hline(c, f1, hit, wn);
        P.dot(c, f1, T0, hit, wn, 4);
        P.label(c, f1.X(T0) + 5, f1.Y(hit) - 6, (s.out === "lp" ? "63.2 %" : "36.8 %") + " at t = τ", wn);
        P.vline(c, f1, 5 * T0, ink3); P.label(c, f1.X(5 * T0) - 4, f1.Y(0.5), "5τ: within 0.7 %", ink3, "right");
        // initial-slope tangent reaches the final value at t = τ
        c.save(); c.strokeStyle = wn; c.setLineDash([2, 3]); c.beginPath();
        if (s.out === "lp") { c.moveTo(f1.X(0), f1.Y(0)); c.lineTo(f1.X(T0), f1.Y(1)); } else { c.moveTo(f1.X(0), f1.Y(1)); c.lineTo(f1.X(T0), f1.Y(0)); }
        c.stroke(); c.restore();
      }
      P.label(c, L + 8, 30, "vin", ink3); P.label(c, L + 44, 30, "vout", an);
      var imax = Math.max.apply(null, d.cur.map(Math.abs)) || 1;
      var f2 = P.frame(c, { x: L, y: 262, w: w, h: 100 }, { xr: [0, d.tEnd], yr: [Math.min(0, -imax * 1.1), imax * 1.1], xlabel: "time (s)", ylabel: "i (A)", ny: 3 });
      P.trace(c, f2, d.ts, d.cur, ok, 2);
      P.label(c, L + 8, 278, s.ckt === "rc" ? "capacitor current: jumps at an edge" : "inductor current: never jumps", ok);

      var fc = 1 / (2 * Math.PI * T0);
      var stored = s.ckt === "rc" ? 0.5 * s.c : 0.5 * s.l / (s.r * s.r);
      read.innerHTML =
        "<span>τ = " + (s.ckt === "rc" ? "RC" : "L/R") + " <b>" + P.si(T0, "s") + "</b></span>" +
        "<span>f<sub>3dB</sub> = 1/(2πτ) <b>" + P.si(fc, "Hz") + "</b></span>" +
        "<span>t<sub>10–90</sub> = 2.2τ <b>" + P.si(2.197 * T0, "s") + "</b></span>" +
        "<span>energy stored at 1 V " + (s.ckt === "rc" ? "½CV²" : "½LI²") + " <b>" + P.si(stored, "J") + "</b></span>";
      var msg = {
        step: s.ckt === "rc" ? "A capacitor's <b>voltage</b> cannot jump (that would need infinite current), so v<sub>C</sub> starts at 0 and rises as 1 − e<sup>−t/τ</sup>. The current jumps to V/R at once and decays." : "An inductor's <b>current</b> cannot jump (that would need infinite voltage), so i<sub>L</sub> starts at 0 and rises as 1 − e<sup>−t/τ</sup>. The voltage across L jumps to the full step and decays.",
        pulse: "A pulse is a step up followed by a step down. Make it shorter than τ and the low-pass output never reaches the top: the pulse is smeared. That is exactly how an RC wire slows a digital edge.",
        square: "Period ≫ τ: the output settles every half cycle. Period ≪ τ: the low-pass output barely moves and sits at the average (0.5 V) with a small triangle ripple, and the high-pass output looks like the input with its DC removed. This is a crude integrator and differentiator."
      };
      note.innerHTML = msg[s.input];
    }

    var cktSeg = UI.seg([["rc", "RC"], ["rl", "RL"]], "rc", function (v) { s.ckt = v; cSl.hidden = v !== "rc"; lSl.hidden = v !== "rl"; outSeg.relabel(); render(); });
    var outSeg = el("span");
    outSeg.relabel = function () {
      outSeg.innerHTML = "";
      var items = s.ckt === "rc" ? [["lp", "Across C (low-pass)"], ["hp", "Across R (high-pass)"]] : [["lp", "Across R (low-pass)"], ["hp", "Across L (high-pass)"]];
      outSeg.appendChild(UI.seg(items, s.out, function (v) { s.out = v; render(); }));
    };
    outSeg.relabel();
    var inSeg = UI.seg([["step", "Step"], ["pulse", "Pulse"], ["square", "Square wave"]], "step", function (v) { s.input = v; wSl.hidden = v !== "pulse"; pSl.hidden = v !== "square"; render(); });
    var rSl = P.logSlider("R", 10, 1e5, s.r, function (x) { return P.si(x, "Ω"); }, function (x) { s.r = x; render(); });
    var cSl = P.logSlider("C", 1e-11, 1e-5, s.c, function (x) { return P.si(x, "F"); }, function (x) { s.c = x; render(); });
    var lSl = P.logSlider("L", 1e-6, 1e-1, s.l, function (x) { return P.si(x, "H"); }, function (x) { s.l = x; render(); });
    var wSl = UI.slider("Pulse width", 0.1, 8, 0.1, s.width, function (x) { return x.toFixed(1) + " τ"; }, function (x) { s.width = x; render(); });
    var pSl = UI.slider("Square period", 0.2, 20, 0.1, s.per, function (x) { return x.toFixed(1) + " τ"; }, function (x) { s.per = x; render(); });
    lSl.hidden = true; wSl.hidden = true; pSl.hidden = true;

    root.appendChild(el("div", { class: "simbar" }, [cktSeg, outSeg, inSeg]));
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,330px) minmax(0,1fr)" }, [sch, cv]));
    root.appendChild(el("div", { class: "controls" }, [rSl, cSl, lSl, wSl, pSl]));
    root.appendChild(read);
    root.appendChild(note);
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="firstorder"]').forEach(init);
  });
})();
