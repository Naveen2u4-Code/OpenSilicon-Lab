/* Live CMOS inverter DC simulation.
   Long-channel square-law model with channel-length modulation and a smooth
   subthreshold transition (EKV-style overdrive). For each Vin the output node
   is solved by bisection on KCL: Idn(Vin, Vout) = Idp(Vin, Vout). */
(function () {
  "use strict";
  var NVT = 1.4 * 0.02585; // n * kT/q at 300 K

  function veff(vov) { // smooth max(vov, 0)
    var x = vov / (2 * NVT);
    return x > 40 ? vov : 2 * NVT * Math.log(1 + Math.exp(x));
  }
  function ids(vgs, vds, vt, k, lam) {
    if (vds <= 0) return 0;
    var ve = veff(vgs - vt);
    var i = vds < ve ? k * (ve * vds - 0.5 * vds * vds) : 0.5 * k * ve * ve;
    return i * (1 + lam * vds);
  }

  function solve(p) {
    var N = 241, pts = [];
    for (var j = 0; j < N; j++) {
      var vin = (p.vdd * j) / (N - 1);
      var lo = 0, hi = p.vdd;
      for (var it = 0; it < 50; it++) {
        var mid = 0.5 * (lo + hi);
        var f = ids(vin, mid, p.vtn, p.kn, p.lam) - ids(p.vdd - vin, p.vdd - mid, p.vtp, p.kp, p.lam);
        if (f > 0) hi = mid; else lo = mid;
      }
      var vout = 0.5 * (lo + hi);
      pts.push({ vin: vin, vout: vout, id: ids(vin, vout, p.vtn, p.kn, p.lam) });
    }
    // metrics
    var vm = null, gmax = 0, vil = null, vih = null;
    for (var i = 1; i < N; i++) {
      var a = pts[i - 1], b = pts[i];
      if (vm === null && a.vout - a.vin >= 0 && b.vout - b.vin < 0) {
        var t = (a.vout - a.vin) / ((a.vout - a.vin) - (b.vout - b.vin));
        vm = a.vin + t * (b.vin - a.vin);
      }
      var g = (b.vout - a.vout) / (b.vin - a.vin);
      if (-g > gmax) gmax = -g;
      if (vil === null && g <= -1) vil = a.vin;
      if (vil !== null && g <= -1) vih = b.vin;
    }
    var voh = pts[0].vout, vol = pts[N - 1].vout;
    return {
      pts: pts, vm: vm, gain: gmax, vil: vil, vih: vih,
      nml: vil !== null ? vil - vol : null,
      nmh: vih !== null ? voh - vih : null,
      ipeak: pts.reduce(function (m, q) { return Math.max(m, q.id); }, 0)
    };
  }

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function draw(canvas, p, r) {
    var dpr = window.devicePixelRatio || 1;
    var W = canvas.clientWidth, H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    var c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    var L = 42, R = 14, T = 14, B = 34;
    var pw = W - L - R, ph = H - T - B;
    var VMAX = p.vdd;
    var STEP = p.vdd <= 1.2 ? 0.2 : p.vdd <= 2.0 ? 0.3 : 0.5;
    function X(v) { return L + (v / VMAX) * pw; }
    function Y(v) { return T + ph - (v / VMAX) * ph; }
    var ink = css("--ink-2"), line = css("--line"), acc = css("--digital"), ana = css("--analog"), ok = css("--ok");

    // grid + axes
    c.strokeStyle = line; c.lineWidth = 1; c.font = "11px " + css("--mono"); c.fillStyle = ink;
    for (var g = 0; g <= VMAX + 1e-9; g += STEP) {
      c.beginPath(); c.moveTo(X(g), T); c.lineTo(X(g), T + ph); c.stroke();
      c.beginPath(); c.moveTo(L, Y(g)); c.lineTo(L + pw, Y(g)); c.stroke();
      c.textAlign = "center"; c.fillText(g.toFixed(1), X(g), T + ph + 14);
      c.textAlign = "right"; c.fillText(g.toFixed(1), L - 6, Y(g) + 4);
    }
    c.textAlign = "center"; c.fillText("Vin (V)", L + pw / 2, H - 4);
    c.save(); c.translate(11, T + ph / 2); c.rotate(-Math.PI / 2); c.fillText("Vout (V)", 0, 0); c.restore();

    // Vout = Vin reference
    c.setLineDash([4, 4]); c.strokeStyle = ink; c.globalAlpha = 0.5;
    c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(p.vdd), Y(p.vdd)); c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;

    // short-circuit current (scaled to right axis)
    var imax = r.ipeak || 1;
    c.strokeStyle = ana; c.lineWidth = 1.8; c.beginPath();
    r.pts.forEach(function (q, i) {
      var y = T + ph - (q.id / imax) * ph * 0.85;
      if (i) c.lineTo(X(q.vin), y); else c.moveTo(X(q.vin), y);
    });
    c.stroke();
    c.fillStyle = ana; c.textAlign = "left";
    c.fillText("Isc peak " + (imax * 1e6).toFixed(0) + " µA", L + 8, T + 14);

    // VTC
    c.strokeStyle = acc; c.lineWidth = 2.6; c.beginPath();
    r.pts.forEach(function (q, i) { if (i) c.lineTo(X(q.vin), Y(q.vout)); else c.moveTo(X(q.vin), Y(q.vout)); });
    c.stroke();

    // VIL / VIH markers
    c.strokeStyle = ok; c.lineWidth = 1; c.setLineDash([2, 3]);
    [r.vil, r.vih].forEach(function (v) {
      if (v === null) return;
      c.beginPath(); c.moveTo(X(v), T); c.lineTo(X(v), T + ph); c.stroke();
    });
    c.setLineDash([]);

    // operating point
    var k = Math.round((p.vin / p.vdd) * (r.pts.length - 1));
    k = Math.max(0, Math.min(r.pts.length - 1, k));
    var op = r.pts[k];
    c.fillStyle = acc; c.beginPath(); c.arc(X(op.vin), Y(op.vout), 5, 0, 2 * Math.PI); c.fill();
    if (r.vm !== null) {
      c.fillStyle = ink; c.beginPath(); c.arc(X(r.vm), Y(r.vm), 3, 0, 2 * Math.PI); c.fill();
      c.textAlign = "left"; c.fillText("VM", X(r.vm) + 6, Y(r.vm) - 6);
    }
    return op;
  }

  function init(root) {
    var canvas = root.querySelector("canvas");
    var inputs = root.querySelectorAll("input[type=range]");
    var out = root.querySelector(".readout");
    function params() {
      var v = {};
      inputs.forEach(function (i) {
        v[i.name] = parseFloat(i.value);
        var o = root.querySelector('output[for="' + i.id + '"]');
        if (o) o.textContent = i.dataset.fmt === "ratio" ? (+i.value).toFixed(2) : (+i.value).toFixed(2) + " V";
      });
      var kn = 200e-6; // A/V^2 (W/L scaled)
      return {
        vdd: v.vdd, vtn: v.vt, vtp: v.vt, kn: kn, kp: kn / v.ratio, lam: 0.08,
        vin: (v.vinpct / 100) * v.vdd
      };
    }
    function run() {
      var p = params();
      var o = root.querySelector('output[for="sim-vin"]');
      if (o) o.textContent = p.vin.toFixed(2) + " V";
      var r = solve(p);
      var op = draw(canvas, p, r);
      function f(x, u) { return x === null ? "–" : x.toFixed(2) + (u || " V"); }
      out.innerHTML =
        "<span>VM <b>" + f(r.vm) + "</b></span>" +
        "<span>|gain|max <b>" + r.gain.toFixed(1) + "</b></span>" +
        "<span>NML <b>" + f(r.nml) + "</b></span>" +
        "<span>NMH <b>" + f(r.nmh) + "</b></span>" +
        "<span>Vout @ op <b>" + op.vout.toFixed(3) + " V</b></span>";
    }
    inputs.forEach(function (i) { i.addEventListener("input", run); });
    window.addEventListener("resize", run);
    if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", run);
    run();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-sim=inverter]").forEach(init);
  });
})();
