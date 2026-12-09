/* A16: charge-pump PLL lock transient. A time-step model of the lab's loop: PFD, charge pump, R-C1 with C2,
   VCO f = 107.5 MHz + 450 MHz/V (vc - 1 V), divider N. fref = 10 MHz; optional +5 % reference step. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, FREF = 10e6, T = 15e-6, DT = 0.05e-9, TSTEP = 7.5e-6;

  function init(root) {
    var s = { icp: 20e-6, r: 10e3, c1: 50e-12, n: 16, step: true };
    var mk = function (h, a) { return el("canvas", { class: "plotcanvas", style: "height:" + h + "px", role: "img", "aria-label": a }); };
    var cvF = mk(230, "Output frequency against time, averaged over each reference period"), cvV = mk(150, "Control voltage against time"), out = el("div");

    function run() {
      var c2 = s.c1 / 20, phr = 0, phv = 0, up = 0, dn = 0, vc = 1, vz = 1, t = 0, i;
      var steps = Math.round(T / DT), per = Math.round(1 / FREF / DT), keepV = 100, fA = [], vA = [], last = 0;
      for (i = 0; i < steps; i++) {
        t += DT;
        var fr = FREF * (s.step && t > TSTEP ? 1.05 : 1), fv = Math.max(0, 107.5e6 + 450e6 * (vc - 1));
        var r0 = Math.floor(phr), v0 = Math.floor(phv);
        phr += fr * DT; phv += fv / s.n * DT;
        if (Math.floor(phr) > r0) up = 1;
        if (Math.floor(phv) > v0) dn = 1;
        if (up && dn) { up = 0; dn = 0; }
        var ic = s.icp * (up - dn), ir = (vc - vz) / s.r;
        vc += (ic - ir) / c2 * DT; vz += ir / s.c1 * DT;
        vc = Math.max(0, Math.min(1.8, vc));
        if ((i + 1) % per === 0) { fA.push([t, s.n * (phv - last) * FREF]); last = phv; }
        if ((i + 1) % keepV === 0) vA.push([t, vc]);
      }
      return { f: fA, v: vA };
    }

    function render() {
      var d = run(), tgt1 = s.n * FREF, tgt2 = tgt1 * 1.05;
      var wn = Math.sqrt(s.icp * 450e6 / (s.n * s.c1)), z = s.r * s.c1 * wn / 2;
      var lock = null, i, pk = 0;
      for (i = 0; i < d.f.length; i++) {
        var t = d.f[i][0], f = d.f[i][1];
        if (t < TSTEP || !s.step) { if (Math.abs(f - tgt1) > 0.01 * tgt1) lock = t; }
        else pk = Math.max(pk, f);
      }
      var lo = 80e6, hi = Math.max(tgt2 * 1.25, 230e6);
      var g = P.setup(cvF), c = g.c, L = 58, fr = P.frame(c, { x: L, y: 8, w: g.W - L - 16, h: g.H - 40 }, { xr: [0, T * 1e6], yr: [lo / 1e6, hi / 1e6], xfmt: function (v) { return v + " µs"; }, yfmt: function (v) { return String(v); }, ylabel: "MHz" });
      P.hline(c, fr, tgt1 / 1e6, P.css("--ok"));
      if (s.step) { c.save(); c.strokeStyle = P.css("--ok"); c.setLineDash([4, 4]); c.beginPath(); c.moveTo(fr.X(TSTEP * 1e6), fr.Y(tgt2 / 1e6)); c.lineTo(fr.X(T * 1e6), fr.Y(tgt2 / 1e6)); c.stroke(); c.restore(); }
      P.trace(c, fr, d.f.map(function (p) { return p[0] * 1e6; }), d.f.map(function (p) { return p[1] / 1e6; }), P.css("--analog"), 2);
      P.label(c, fr.X(3), fr.Y(tgt1 / 1e6) + 16, "N fref = " + (tgt1 / 1e6).toFixed(0) + " MHz", P.css("--ok"));
      var g2 = P.setup(cvV), c2 = g2.c, fv = P.frame(c2, { x: L, y: 8, w: g2.W - L - 16, h: g2.H - 40 }, { xr: [0, T * 1e6], yr: [0.8, 1.6], xfmt: function (v) { return v + " µs"; }, yfmt: function (v) { return v.toFixed(1); }, ylabel: "vc (V)", ny: 4 });
      P.trace(c2, fv, d.v.map(function (p) { return p[0] * 1e6; }), d.v.map(function (p) { return p[1]; }), P.css("--digital"), 1.2);
      var os = s.step && pk ? 100 * (pk - tgt2) / (tgt2 - tgt1) : null, ratio = FREF * 2 * Math.PI / wn;
      var msg;
      if (ratio < 8) msg = "The loop is fast compared with the reference: ω<sub>n</sub> is only " + ratio.toFixed(1) + " times below 2π f<sub>ref</sub>. The PFD samples once per reference period, so the linear theory no longer holds; keep the bandwidth below about f<sub>ref</sub>/10.";
      else if (z < 0.5) msg = "Low damping: the frequency rings before it settles. Raise R, or C1, to add phase margin.";
      else if (z > 2) msg = "Heavy damping: no overshoot, but the slow pole from C1 makes the last part of the settling long.";
      else msg = "A well-behaved loop. The spikes on vc are the charge pump's pulses through R; C2 smooths them. They modulate the VCO at f<sub>ref</sub> and cause reference spurs.";
      out.innerHTML = "<div class='readout'><span>ω<sub>n</sub>/2π <b>" + P.si(wn / 2 / Math.PI, "Hz") + "</b></span><span>ζ <b>" + z.toFixed(2) + "</b></span><span>locked within 1 % from <b>" + (lock === null ? "start" : (lock * 1e6).toFixed(1) + " µs") + "</b></span>" + (os !== null ? "<span>overshoot after the step <b>" + os.toFixed(0) + " %</b></span>" : "") + "</div><p class='simnote'>" + msg + "</p>";
    }
    root.appendChild(el("div", { class: "chips" }, [UI.seg([[1, "reference step +5 % at 7.5 µs"], [0, "no step"]], 1, function (v) { s.step = !!v; render(); })]));
    root.appendChild(cvF); root.appendChild(cvV);
    root.appendChild(el("div", { class: "controls" }, [
      P.logSlider("charge pump", 2e-6, 200e-6, s.icp, function (v) { return P.si(v, "A"); }, function (v) { s.icp = v; render(); }),
      P.logSlider("R", 1e3, 100e3, s.r, function (v) { return P.si(v, "Ω"); }, function (v) { s.r = v; render(); }),
      P.logSlider("C1", 5e-12, 500e-12, s.c1, function (v) { return P.si(v, "F"); }, function (v) { s.c1 = v; render(); }),
      UI.slider("divider N", 12, 20, 1, s.n, String, function (v) { s.n = v; render(); })
    ]));
    root.appendChild(out); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="plllock"]').forEach(init); });
})();
