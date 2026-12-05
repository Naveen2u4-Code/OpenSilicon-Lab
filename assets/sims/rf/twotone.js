/* RF · two-tone test and the third-order intercept.
   A weakly nonlinear amplifier y = a1 x + a3 x^3, driven by two equal tones of amplitude A
   at f1 and f2, gives at each fundamental  a1 A + (9/4) a3 A^3
   and at 2f1 - f2 and 2f2 - f1             (3/4) a3 A^3.
   Extrapolated, the two lines meet at the input intercept A_IIP3 = sqrt(4/3 |a1/a3|).
   a3 < 0 (compressive): the input 1 dB compression point of one tone sits 9.6 dB below IIP3.
   Everything is in dBm per tone into 50 ohm. */
(function () {
  "use strict";
  var el = UI.el, P = Plot;
  function dbm(a) { return 10 * Math.log10(a * a / 2 / 50 / 1e-3); }    // amplitude (V) -> dBm in 50 ohm
  function amp(p) { return Math.sqrt(2 * 50 * 1e-3 * Math.pow(10, p / 10)); }

  function init(root) {
    var s = { g: 15, iip3: -5, pin: -30, f1: 2400, df: 1 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" }), sp = el("canvas", { class: "plotcanvas", style: "height:200px" });
    var out = el("div"), ctl = el("div", { class: "controls" });

    function render() {
      var a1 = Math.pow(10, s.g / 20), AI = amp(s.iip3), a3 = -4 / 3 * a1 / (AI * AI);
      var fund = function (p) { var A = amp(p); return a1 * A + 9 / 4 * a3 * A * A * A; };
      var im3 = function (p) { var A = amp(p); return Math.abs(3 / 4 * a3 * A * A * A); };
      var pmax = s.iip3 + 10, pmin = s.iip3 - 50, xs = P.linspace(pmin, pmax, 400);
      // the polynomial model folds over past its peak: stop the real curve there
      var ApK = Math.sqrt(a1 / (3 * 9 / 4 * Math.abs(a3)));
      var real = function (p, f) { return amp(p) > ApK ? null : f(p); };
      var oip3 = s.iip3 + s.g;
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 250 }, { xr: [pmin, pmax], yr: [oip3 - 110, oip3 + 35], xlabel: "input power per tone (dBm)", ylabel: "output per tone (dBm)",
        xfmt: function (v) { return v.toFixed(0); }, yfmt: function (v) { return v.toFixed(0); } });
      P.trace(c, f, xs, xs.map(function (p) { return p + s.g; }), P.css("--analog"), 1.2, [5, 4]);
      P.trace(c, f, xs, xs.map(function (p) { return oip3 + 3 * (p - s.iip3); }), P.css("--warn"), 1.2, [5, 4]);
      P.trace(c, f, xs, xs.map(function (p) { return real(p, function (q) { return dbm(fund(q)); }); }), P.css("--analog"), 2.6);
      P.trace(c, f, xs, xs.map(function (p) { return real(p, function (q) { return dbm(im3(q)); }); }), P.css("--warn"), 2.6);
      P.dot(c, f, s.iip3, oip3, P.css("--ink"), 5);
      var p1 = s.iip3 - 9.64;
      P.vline(c, f, p1, P.css("--ok"));
      P.vline(c, f, s.pin, P.css("--ink-3"));
      P.label(c, L + 8, 28, "fundamental (slope 1)", P.css("--analog"));
      P.label(c, L + 8, 44, "IM3 at 2f1−f2 (slope 3)", P.css("--warn"));
      P.label(c, L + 8, 60, "● intercept (IIP3, OIP3)   green: one-tone P1dB", P.css("--ink"));

      // spectrum at the chosen input power
      var pf = dbm(fund(s.pin)), pi = dbm(im3(s.pin)), ok = amp(s.pin) <= ApK;
      var g2 = P.setup(sp), c2 = g2.c, w2 = g2.W - L - 16, fs = [s.f1 - s.df, s.f1, s.f1 + s.df, s.f1 + 2 * s.df];
      var floor = Math.min(pi, pf) - 25;
      var f2 = P.frame(c2, { x: L, y: 12, w: w2, h: 150 }, { xr: [s.f1 - 2.5 * s.df, s.f1 + 3.5 * s.df], yr: [floor, pf + 10], xlabel: "frequency (MHz)", ylabel: "dBm",
        xfmt: function (v) { return v.toFixed(s.df < 1 ? 1 : 0); }, yfmt: function (v) { return v.toFixed(0); } });
      [[fs[0], pi, "--warn"], [fs[1], pf, "--analog"], [fs[2], pf, "--analog"], [fs[3], pi, "--warn"]].forEach(function (t) {
        if (!ok) return;
        c2.save(); c2.strokeStyle = P.css(t[2]); c2.lineWidth = 3;
        c2.beginPath(); c2.moveTo(f2.X(t[0]), f2.Y(floor)); c2.lineTo(f2.X(t[0]), f2.Y(t[1])); c2.stroke(); c2.restore();
      });
      var imd = pf - pi;
      out.innerHTML = "<div class='readout'>" +
        "<span>OIP3 = IIP3 + G = <b>" + oip3.toFixed(1) + " dBm</b></span>" +
        "<span>input P1dB ≈ IIP3 − 9.6 = <b>" + p1.toFixed(1) + " dBm</b></span>" +
        (ok ? "<span>each tone out = <b>" + pf.toFixed(1) + " dBm</b></span><span>IM3 out = <b>" + pi.toFixed(1) + " dBm</b></span>" +
          "<span>IMD = <b>" + imd.toFixed(1) + " dBc</b> (2 × (IIP3 − P<sub>in</sub>) = " + (2 * (s.iip3 - s.pin)).toFixed(1) + ")</span>" +
          "<span>IIP3 from the spectrum = P<sub>in</sub> + IMD/2 = <b>" + (s.pin + imd / 2).toFixed(1) + " dBm</b></span>"
          : "<span><b>driven past saturation</b>: this third-order model no longer applies</span>") + "</div>" +
        "<p class='simnote'>Lower the input by 10 dB: the tones drop 10 dB, the IM3 products 30 dB, so the gap (IMD) widens by 20 dB. That 3:1 slope is how IIP3 is measured: read IMD on a spectrum analyser at a low input and compute P<sub>in</sub> + IMD/2. Near and past P1dB the slopes bend and the formula reads wrong, which is why the measurement is done well below compression.</p>";
    }
    ctl.appendChild(UI.slider("input per tone (dBm)", -60, 5, 0.5, s.pin, function (v) { return v.toFixed(1); }, function (v) { s.pin = v; render(); }));
    ctl.appendChild(UI.slider("gain G (dB)", 0, 30, 0.5, s.g, function (v) { return v.toFixed(1); }, function (v) { s.g = v; render(); }));
    ctl.appendChild(UI.slider("IIP3 (dBm)", -25, 20, 0.5, s.iip3, function (v) { return v.toFixed(1); }, function (v) { s.iip3 = v; render(); }));
    ctl.appendChild(UI.slider("tone spacing (MHz)", 0.1, 10, 0.1, s.df, function (v) { return v.toFixed(1); }, function (v) { s.df = v; render(); }));
    root.appendChild(cv); root.appendChild(sp); root.appendChild(ctl); root.appendChild(out);
    render(); window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-twotone"]').forEach(init);
  });
})();
