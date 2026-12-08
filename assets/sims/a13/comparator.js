/* A13 · StrongARM comparator. The lab's transistors (level-1 square law, same sizes and capacitors) integrated
   in the browser with a 0.1 ps step; the tail node, which has no capacitor in the lab netlist, gets 2 fF here.
   Top plot: the four internal nodes after the clock edge. Bottom plot: decision time against input difference. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  var VDD = 1.8, VT = 0.5, LAM = 0.1, KN = 200e-6, KP = 80e-6, CT = 2e-15, CPQ = 10e-15, T0 = 50e-12;

  // current from node a to node b of an NMOS with gate g (either terminal may be the drain)
  function fet(k, g, a, b) {
    var sg = 1, t;
    if (a < b) { t = a; a = b; b = t; sg = -1; }
    var ov = g - b - VT, ds = a - b;
    if (ov <= 0) return 0;
    return sg * k * (ds < ov ? (ov - ds / 2) * ds : ov * ov / 2) * (1 + LAM * ds);
  }
  function pfet(k, g, a, b) { return -fet(k, -g, -a, -b); }

  // returns the decision time (clock edge to |difference| = VDD/2) or null; rec collects the waveforms
  function run(s, dv, tEnd, rec) {
    var dt = 1e-13, n = Math.round(tEnd / dt);
    var kt = KN * 16, k1 = KN * s.w1 / 0.5, k3 = KN * 4, k5 = KP * 8, k7 = KP * 4;
    var ip = s.vcm + dv / 2, inn = s.vcm - dv / 2;
    var p = VDD, q = VDD, op = VDD, on = VDD, t = Math.max(0, s.vcm - VT), td = null;
    for (var i = 0; i < n; i++) {
      var time = i * dt, ck = time < T0 - 1e-11 ? 0 : time > T0 + 1e-11 ? VDD : VDD * (time - T0 + 1e-11) / 2e-11;
      var i0 = fet(kt, ck, t, 0), i1 = fet(k1, ip, p, t), i2 = fet(k1, inn, q, t);
      var i3 = fet(k3, op, on, p), i4 = fet(k3, on, op, q);
      var j5 = pfet(k5, op, VDD, on), j6 = pfet(k5, on, VDD, op);
      var j7 = pfet(k7, ck, VDD, on), j8 = pfet(k7, ck, VDD, op), j9 = pfet(k7, ck, VDD, p), ja = pfet(k7, ck, VDD, q);
      t += dt * (i1 + i2 - i0) / CT;
      p += dt * (i3 + j9 - i1) / CPQ; q += dt * (i4 + ja - i2) / CPQ;
      on += dt * (j5 + j7 - i3) / s.co; op += dt * (j6 + j8 - i4) / s.co;
      if (td === null && Math.abs(op - on) >= VDD / 2) { td = time - T0; if (!rec) return td; }
      if (rec && i % 20 === 0) { rec.t.push(time - T0); rec.ck.push(ck); rec.p.push(p); rec.q.push(q); rec.op.push(op); rec.on.push(on); }
    }
    return td;
  }

  function init(root) {
    var s = { dv: 10e-3, vcm: 0.9, co: 20e-15, w1: 8 }, sign = 1;
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px", role: "img", "aria-label": "StrongARM comparator waveforms" });
    var cv2 = el("canvas", { class: "plotcanvas", style: "height:215px", role: "img", "aria-label": "Decision time against input difference" });
    var out = el("div");
    function render() {
      var first = run(s, sign * s.dv, 12e-9), span = first === null ? 4e-9 : Math.min(12e-9, Math.max(4e-10, first * 1.5));
      var r = { t: [], ck: [], p: [], q: [], op: [], on: [] };
      run(s, sign * s.dv, span + T0, r);
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 26, w: w, h: 228 }, { xr: [-T0, span], yr: [-0.1, 1.95], xlabel: "time after the clock edge (s)", ylabel: "V" });
      P.trace(c, f, r.t, r.ck, P.css("--ink-3"), 1.2, [4, 4]);
      P.trace(c, f, r.t, r.p, P.css("--ok"), 1.4, [6, 3]); P.trace(c, f, r.t, r.q, "#b0408f", 1.4, [6, 3]);
      P.trace(c, f, r.t, r.op, P.css("--analog"), 2.6); P.trace(c, f, r.t, r.on, P.css("--digital"), 2.6);
      if (first !== null) P.vline(c, f, first, P.css("--ink-2"));
      var lx = L;
      [["clock", "--ink-3"], ["p", "--ok"], ["q", "#b0408f"], ["VOUT+", "--analog"], ["VOUT−", "--digital"]].forEach(function (k) {
        P.label(c, lx, 16, k[0], k[1][0] === "#" ? k[1] : P.css(k[1])); lx += k[0].length * 8 + 18;
      });
      var xs = P.logspace(1e-5, 1e-1, 13), ys = xs.map(function (d) { var v = run(s, d, 12e-9); return v === null ? null : v * 1e9; });
      var fin = ys.filter(function (v) { return v !== null; });
      var top = Math.max(0.2, (fin.length ? Math.max.apply(null, fin) : 1) * 1.15);
      var g2 = P.setup(cv2), c2 = g2.c;
      var f2 = P.frame(c2, { x: L, y: 8, w: w, h: 160 }, { xr: [1e-5, 1e-1], yr: [0, top], xlog: true, xlabel: "input difference (V)", ylabel: "ns", ny: 4, yfmt: function (v) { return v.toFixed(top < 1 ? 2 : 1); } });
      P.trace(c2, f2, xs, ys, P.css("--analog"), 2.4);
      if (first !== null) P.dot(c2, f2, s.dv, first * 1e9, P.css("--digital"), 5);
      var a = ys[0], b = ys[3], tau = a !== null && b !== null ? (a - b) * 1e-9 / Math.LN10 : null;
      out.innerHTML = "<div class='readout'><span>decision <b>" + (first === null ? "none in 12 ns" : sign > 0 ? "VOUT+ high" : "VOUT− high") + "</b></span><span>decision time <b>" + P.si(first, "s") + "</b></span>" +
        "<span>regeneration τ <b>" + P.si(tau, "s") + "</b></span><span>each decade of input costs <b>" + P.si(tau === null ? null : tau * Math.LN10, "s") + "</b></span></div>" +
        "<p class='simnote'>" + (s.vcm < 0.7 ? "Low common mode: the input pair has little overdrive, so p and q discharge slowly and the latch starts late." :
          s.vcm > 1.2 ? "High common mode: p and q fall fast, but the input pair leaves saturation early. Speed stops improving while the latch's own mismatch counts for more (6.1 mV of offset sigma at 1.3 V in the lab, against 3.5 mV at 0.9 V)." :
          "The lower curve is a straight line on a log axis: the latch grows the difference as e<sup>t/τ</sup>, so a ten times smaller input needs τ ln 10 more time.") + "</p>";
    }
    var sl = {
      dv: P.logSlider("input difference", 10e-6, 100e-3, s.dv, function (v) { return P.si(v, "V"); }, function (v) { s.dv = v; render(); }),
      vcm: UI.slider("common mode", 0.6, 1.6, 0.05, s.vcm, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vcm = v; render(); }),
      co: P.logSlider("output capacitance", 5e-15, 100e-15, s.co, function (v) { return P.si(v, "F"); }, function (v) { s.co = v; render(); }),
      w1: UI.slider("input pair W", 2, 32, 1, s.w1, function (v) { return v + " µm"; }, function (v) { s.w1 = v; render(); })
    };
    var seg = UI.seg([["p", "VIN+ > VIN−"], ["n", "VIN+ < VIN−"]], "p", function (v) { sign = v === "p" ? 1 : -1; render(); });
    root.appendChild(el("div", { class: "chips" }, [seg])); root.appendChild(cv); root.appendChild(cv2);
    root.appendChild(el("div", { class: "controls" }, [sl.dv, sl.vcm, sl.co, sl.w1])); root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="strongarm"]').forEach(init); });
})();
