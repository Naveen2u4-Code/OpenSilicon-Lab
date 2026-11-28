/* A01 · Second-order response of a series RLC circuit to a 1 V step.
   Closed-form solution for all three damping cases; v_R = R·i and v_L = v_in − v_R − v_C.
   The s-plane panel shows the two poles and the path they take as R changes
   (a circle of radius ωn while underdamped, then the real axis). */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = Ckt;

  function response(R, L, Cc, t) {
    var wn = 1 / Math.sqrt(L * Cc), z = R / 2 * Math.sqrt(Cc / L), vc, dv;
    if (z < 0.9999) {
      var sg = z * wn, wd = wn * Math.sqrt(1 - z * z), e = Math.exp(-sg * t);
      vc = 1 - e * (Math.cos(wd * t) + sg / wd * Math.sin(wd * t));
      dv = e * wn * wn / wd * Math.sin(wd * t);
    } else if (z <= 1.0001) {
      var e2 = Math.exp(-wn * t);
      vc = 1 - (1 + wn * t) * e2; dv = wn * wn * t * e2;
    } else {
      var r = Math.sqrt(z * z - 1), p1 = wn * (z - r), p2 = wn * (z + r);
      vc = 1 - (p2 * Math.exp(-p1 * t) - p1 * Math.exp(-p2 * t)) / (p2 - p1);
      dv = p1 * p2 * (Math.exp(-p1 * t) - Math.exp(-p2 * t)) / (p2 - p1);
    }
    var i = Cc * dv;
    return { vc: vc, i: i, vr: R * i, vl: 1 - R * i - vc };
  }

  function init(root) {
    var s = { r: 200, l: 1e-3, c: 10e-9, out: "c" };
    var sch = el("div", { class: "cktpanel" });
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var sp = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var read = el("div", { class: "readout" });

    function drawSch() {
      var b = C.vsrc(40, 50, 170) + C.text(62, 116, "1 V step", "t", "start");
      b += C.wire([[40, 50], [60, 50]]) + C.res(60, 50, 150, 50, "R " + P.si(s.r, "Ω"), s.out === "r" ? "hot" : "");
      b += C.ind(150, 50, 250, 50, "L " + P.si(s.l, "H"), s.out === "l" ? "hot" : "");
      b += C.wire([[250, 50], [280, 50]]) + C.cap(280, 50, 280, 170, "C " + P.si(s.c, "F"), s.out === "c" ? "hot" : "", -1);
      b += C.wire([[40, 170], [280, 170]]) + C.gnd(160, 172);
      sch.innerHTML = C.svg(330, 190, b);
    }

    function render() {
      drawSch();
      var wn = 1 / Math.sqrt(s.l * s.c), z = s.r / 2 * Math.sqrt(s.c / s.l), f0 = wn / (2 * Math.PI);
      var tEnd;
      if (z < 1) {
        var wd = wn * Math.sqrt(1 - z * z);
        tEnd = Math.min(1.4 * 4 / (z * wn), 20 * 2 * Math.PI / wd);
        tEnd = Math.max(tEnd, 3 * 2 * Math.PI / wd);
      } else { var p1 = wn * (z - Math.sqrt(z * z - 1)); tEnd = 7 / p1; }
      var N = 3000, ts = [], vo = [], vcs = [];
      var key = { c: "vc", r: "vr", l: "vl" }[s.out];
      for (var n = 0; n <= N; n++) { var t = tEnd * n / N, r = response(s.r, s.l, s.c, t); ts.push(t); vo.push(r[key]); vcs.push(r.vc); }
      // measurements on v_C
      var pk = Math.max.apply(null, vcs), os = Math.max(0, (pk - 1) * 100), tpk = ts[vcs.indexOf(pk)], ts2 = 0;
      for (var k = 0; k <= N; k++) if (Math.abs(vcs[k] - 1) > 0.02) ts2 = ts[k];
      var g = P.setup(cv), c = g.c, Lm = 60;
      var lo = Math.min(-0.1, Math.min.apply(null, vo) - 0.1), hi = Math.max(1.2, Math.max.apply(null, vo) + 0.1);
      var f = P.frame(c, { x: Lm, y: 12, w: g.W - Lm - 12, h: g.H - 52 }, { xr: [0, tEnd], yr: [lo, hi], xlabel: "time (s)", ylabel: "vout (V)" });
      P.hline(c, f, 1, P.css("--ink-3"));
      if (s.out === "c") { P.hline(c, f, 1.02, P.css("--line"), [2, 3]); P.hline(c, f, 0.98, P.css("--line"), [2, 3]); }
      P.trace(c, f, ts, vo, P.css("--analog"), 2.6);
      if (s.out === "c" && os > 0.05) { P.dot(c, f, tpk, pk, P.css("--warn"), 4); P.label(c, f.X(tpk) + 6, f.Y(pk) - 4, "overshoot " + os.toFixed(1) + " %", P.css("--warn")); }
      if (s.out === "c" && ts2 > 0) { P.vline(c, f, ts2, P.css("--ok")); P.label(c, f.X(ts2) + 4, f.Y(lo) - 8, "2 % settling", P.css("--ok")); }

      // s-plane
      var g2 = P.setup(sp), c2 = g2.c, sc = 2.2 * wn;
      var side = Math.min(g2.W - 50, g2.H - 50);
      var f2 = P.frame(c2, { x: 40, y: 10, w: side, h: side }, { xr: [-sc, sc * 0.35], yr: [-sc * 0.675, sc * 0.675], xlabel: "σ (1/s)", ylabel: "", ny: 4, nx: 3 });
      c2.save(); c2.strokeStyle = P.css("--ink-3"); c2.beginPath();
      c2.moveTo(f2.X(0), f2.r.y); c2.lineTo(f2.X(0), f2.r.y + f2.r.h); c2.moveTo(f2.r.x, f2.Y(0)); c2.lineTo(f2.r.x + f2.r.w, f2.Y(0)); c2.stroke();
      // root locus as R varies: circle radius wn in LHP, then real axis
      c2.setLineDash([3, 4]); c2.strokeStyle = P.css("--digital"); c2.beginPath();
      var rx = f2.X(wn) - f2.X(0), ry = f2.Y(0) - f2.Y(wn);
      c2.ellipse(f2.X(0), f2.Y(0), rx, ry, 0, Math.PI / 2, 3 * Math.PI / 2); c2.stroke();
      c2.beginPath(); c2.moveTo(f2.r.x, f2.Y(0)); c2.lineTo(f2.X(0), f2.Y(0)); c2.stroke(); c2.restore();
      var poles;
      if (z < 1) poles = [[-z * wn, wn * Math.sqrt(1 - z * z)], [-z * wn, -wn * Math.sqrt(1 - z * z)]];
      else { var rr = Math.sqrt(z * z - 1); poles = [[-wn * (z - rr), 0], [-wn * (z + rr), 0]]; }
      c2.save(); c2.strokeStyle = P.css("--analog"); c2.lineWidth = 2.5;
      poles.forEach(function (p) {
        var x = f2.X(Math.max(p[0], -sc)), y = f2.Y(p[1]);
        c2.beginPath(); c2.moveTo(x - 6, y - 6); c2.lineTo(x + 6, y + 6); c2.moveTo(x + 6, y - 6); c2.lineTo(x - 6, y + 6); c2.stroke();
      });
      c2.restore();
      P.label(c2, f2.r.x + 6, f2.r.y + 16, "jω ↑   × poles", P.css("--analog"));
      P.label(c2, f2.r.x + 6, f2.r.y + f2.r.h - 8, "-- path as R grows", P.css("--digital"));
      if (poles[1][0] < -sc) P.label(c2, f2.r.x + 4, f2.Y(0) - 8, "← 2nd pole further left", P.css("--ink-2"));

      var cls = z < 0.999 ? ["Underdamped", "warn"] : z <= 1.001 ? ["Critically damped", "ok"] : ["Overdamped", ""];
      function pz(p) { return p[1] === 0 ? P.si(p[0], "") : P.si(p[0], "") + " ± j" + P.si(Math.abs(p[1]), ""); }
      read.innerHTML =
        '<span><span class="case ' + cls[1] + '">' + cls[0] + "</span></span>" +
        "<span>ζ = (R/2)√(C/L) <b>" + z.toFixed(3) + "</b></span><span>Q = 1/(2ζ) <b>" + (1 / (2 * z)).toFixed(2) + "</b></span>" +
        "<span>ω<sub>n</sub> = 1/√(LC) <b>" + P.si(wn, "rad/s") + "</b></span><span>f<sub>0</sub> <b>" + P.si(f0, "Hz") + "</b></span>" +
        "<span>poles <b>" + pz(poles[0]) + (z < 1 ? "" : ", " + pz(poles[1])) + "</b> 1/s</span>" +
        (z < 1 ? "<span>overshoot e<sup>−πζ/√(1−ζ²)</sup> <b>" + (100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z))).toFixed(2) + " %</b></span><span>t<sub>peak</sub> = π/ω<sub>d</sub> <b>" + P.si(Math.PI / (wn * Math.sqrt(1 - z * z)), "s") + "</b></span>" : "") +
        "<span>2 % settling <b>" + P.si(ts2, "s") + "</b>" + (z < 1 ? " (rule of thumb 4/ζω<sub>n</sub> = " + P.si(4 / (z * wn), "s") + ")" : "") + "</span>";
    }

    var rSl = P.logSlider("R", 1, 1e4, s.r, function (x) { return P.si(x, "Ω"); }, function (x) { s.r = x; render(); });
    var lSl = P.logSlider("L", 1e-5, 1e-1, s.l, function (x) { return P.si(x, "H"); }, function (x) { s.l = x; render(); });
    var cSl = P.logSlider("C", 1e-10, 1e-5, s.c, function (x) { return P.si(x, "F"); }, function (x) { s.c = x; render(); });
    function preset(r) { return el("button", { type: "button", class: "btn small", text: "R = " + P.si(r, "Ω"), onclick: function () { s.r = r; s.l = 1e-3; s.c = 10e-9; rSl.setValue(r); lSl.setValue(1e-3); cSl.setValue(10e-9); render(); } }); }
    root.appendChild(el("div", { class: "simbar" }, [
      UI.seg([["c", "Across C (low-pass)"], ["r", "Across R (band-pass)"], ["l", "Across L (high-pass)"]], "c", function (v) { s.out = v; render(); })
    ]));
    root.appendChild(el("div", { class: "btnrow" }, [el("span", { class: "inlab", text: "Lab values (L = 1 mH, C = 10 nF):" }), preset(63.25), preset(200), preset(632.5), preset(2000)]));
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,1fr) minmax(0,300px)" }, [cv, sp]));
    root.appendChild(el("div", { class: "cktrow", style: "grid-template-columns:minmax(0,330px) minmax(0,1fr);align-items:center" }, [sch, el("div", { class: "controls", style: "margin-top:0" }, [rSl, lSl, cSl])]));
    root.appendChild(read);
    window.addEventListener("resize", render);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rlc"]').forEach(init);
  });
})();
