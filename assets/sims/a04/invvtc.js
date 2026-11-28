/* A04 · The CMOS inverter, seen by an analog designer: transfer curve, small-signal gain,
   switching threshold VM, unity-gain points VIL/VIH and noise margins.
   Square-law devices with channel-length modulation; for each Vin the output is found
   by bisection so that the NMOS current equals the PMOS current. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function ids(k, vgs, vds, vt, lam) {
    var vov = vgs - vt;
    if (vov <= 0 || vds <= 0) return 0;
    var i = vds < vov ? k * (vov * vds - vds * vds / 2) : 0.5 * k * vov * vov;
    return i * (1 + lam * vds);
  }
  function vout(vin, s) {
    var lo = 0, hi = s.vdd;
    for (var n = 0; n < 60; n++) {
      var m = 0.5 * (lo + hi);
      var inn = ids(s.kn, vin, m, s.vtn, s.lam), ip = ids(s.kp, s.vdd - vin, s.vdd - m, s.vtp, s.lam);
      if (inn > ip) hi = m; else lo = m;
    }
    return 0.5 * (lo + hi);
  }

  function init(root) {
    var s = { vdd: 1.8, vtn: 0.5, vtp: 0.5, kn: 400e-6, ratio: 1, lam: 0.1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:330px" });
    var out = el("div");
    function render() {
      s.kp = s.kn * s.ratio;
      var N = 721, xs = [], ys = [], gs = [];
      for (var i = 0; i < N; i++) { var x = s.vdd * i / (N - 1); xs.push(x); ys.push(vout(x, s)); }
      for (i = 0; i < N; i++) { var a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1); gs.push((ys[b] - ys[a]) / (xs[b] - xs[a])); }
      var vm = null, vil = null, vih = null, gmax = 0, imax = 0;
      for (i = 1; i < N; i++) {
        if (vm === null && ys[i] - xs[i] <= 0 && ys[i - 1] - xs[i - 1] > 0) vm = xs[i - 1] + (xs[i] - xs[i - 1]) * (ys[i - 1] - xs[i - 1]) / ((ys[i - 1] - xs[i - 1]) - (ys[i] - xs[i]));
        if (vil === null && gs[i] <= -1 && gs[i - 1] > -1) vil = xs[i];
        if (gs[i] > -1 && gs[i - 1] <= -1) vih = xs[i - 1];
        if (-gs[i] > gmax) { gmax = -gs[i]; imax = i; }
      }
      var g = P.setup(cv), c = g.c, L = 56, w = g.W - L - 70;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 280 }, { xr: [0, s.vdd], yr: [0, s.vdd], xlabel: "Vin (V)", ylabel: "Vout (V)" });
      P.trace(c, f, [0, s.vdd], [0, s.vdd], P.css("--ink-3"), 1, [4, 4]);
      // gain on a right axis scaled to the plot
      var gtop = Math.max(5, Math.ceil(gmax / 5) * 5);
      P.trace(c, f, xs, gs.map(function (v) { return -v / gtop * s.vdd; }), P.css("--ok"), 1.5);
      P.trace(c, f, xs, ys, P.css("--analog"), 2.6);
      if (vil !== null) { P.vline(c, f, vil, P.css("--digital")); P.vline(c, f, vih, P.css("--digital")); }
      if (vm !== null) P.dot(c, f, vm, vm, P.css("--analog"), 5);
      P.label(c, L + w + 6, 18, "|gain|", P.css("--ok")); P.label(c, L + w + 6, 34, "max " + gtop, P.css("--ok"));
      P.label(c, L + 8, 26, "Vout", P.css("--analog")); P.label(c, L + 60, 26, "|Av| (right scale)", P.css("--ok"));
      var r = Math.sqrt(s.ratio), vmHand = (s.vtn + r * (s.vdd - s.vtp)) / (1 + r);
      var voh = vil !== null ? s.vdd : null;
      out.innerHTML = "<div class='readout'><span>V<sub>M</sub> = <b>" + (vm !== null ? vm.toFixed(3) + " V" : "–") + "</b> (square-law formula " + vmHand.toFixed(3) + " V)</span><span>peak gain <b>" + gmax.toFixed(1) + "</b> at V<sub>in</sub> = " + xs[imax].toFixed(3) + " V</span></div>" +
        (vil !== null ? "<div class='readout'><span>V<sub>IL</sub> = <b>" + vil.toFixed(3) + " V</b></span><span>V<sub>IH</sub> = <b>" + vih.toFixed(3) + " V</b></span><span>NM<sub>L</sub> = V<sub>IL</sub> − 0 = <b>" + vil.toFixed(3) + " V</b></span><span>NM<sub>H</sub> = V<sub>DD</sub> − V<sub>IH</sub> = <b>" + (s.vdd - vih).toFixed(3) + " V</b></span></div>" : "<div class='verdict bad'>The gain never reaches 1: with this supply and these thresholds the inverter cannot restore logic levels.</div>") +
        "<p class='simnote'>The gain peaks at V<sub>M</sub>, where both transistors are saturated: there the inverter is a CMOS amplifier with gain −(g<sub>mn</sub> + g<sub>mp</sub>)/(g<sub>dsn</sub> + g<sub>dsp</sub>). Set λ to 0 and the peak becomes infinite; raise λ (shorter channels) and it falls. Change k<sub>p</sub>/k<sub>n</sub> by 16× and watch V<sub>M</sub> move only a little: it depends on the square root of the ratio.</p>";
    }
    var ctl = el("div", { class: "controls" }, [
      UI.slider("VDD", 0.6, 3.3, 0.05, s.vdd, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vdd = v; render(); }),
      UI.slider("VTn", 0.2, 0.8, 0.01, s.vtn, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vtn = v; render(); }),
      UI.slider("|VTp|", 0.2, 0.8, 0.01, s.vtp, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vtp = v; render(); }),
      P.logSlider("kp / kn", 0.1, 10, s.ratio, function (v) { return v.toPrecision(3); }, function (v) { s.ratio = v; render(); }),
      UI.slider("λ", 0, 0.3, 0.01, s.lam, function (v) { return v.toFixed(2) + " V⁻¹"; }, function (v) { s.lam = v; render(); })
    ]);
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="invvtc"]').forEach(init);
  });
})();
