/* A04 · MOS switches. On-resistance of an NMOS switch, a PMOS switch and a transmission
   gate as the signal voltage VS moves across the supply (deep triode: Ron = 1/(k Vov)),
   the sampling time constant Ron·C, and the charge injected onto the hold capacitor when
   an NMOS switch turns off (about half of its channel charge W L Cox (VDD − VS − VT)). */
(function () {
  "use strict";
  var el = UI.el, P = Plot;

  function init(root) {
    var s = { vdd: 1.8, vt: 0.5, kn: 2e-3, kp: 2e-3, ch: 1e-12, wlcox: 10e-15 };
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" });
    var out = el("div");
    function ron(k, vov) { return vov > 0 ? 1 / (k * vov) : Infinity; }
    function render() {
      var xs = P.linspace(0, s.vdd, 361);
      var rn = xs.map(function (v) { return ron(s.kn, s.vdd - v - s.vt); });
      var rp = xs.map(function (v) { return ron(s.kp, v - s.vt); });
      var rt = xs.map(function (v, i) { var g = (isFinite(rn[i]) ? 1 / rn[i] : 0) + (isFinite(rp[i]) ? 1 / rp[i] : 0); return g > 0 ? 1 / g : Infinity; });
      var fin = rt.filter(isFinite), rmin = Math.min.apply(null, fin);
      var g = P.setup(cv), c = g.c, L = 70, w = g.W - L - 16;
      var lg = function (arr) { return arr.map(function (r) { return isFinite(r) ? Math.log10(r) : null; }); };
      var y0 = Math.floor(Math.log10(rmin)) - 0.2, y1 = y0 + 3;
      var f = P.frame(c, { x: L, y: 10, w: w, h: 250 }, { xr: [0, s.vdd], yr: [y0, y1], xlabel: "signal voltage VS (V)", ylabel: "Ron", yfmt: function (v) { return P.si(Math.pow(10, v), "Ω", 2); } });
      P.trace(c, f, xs, lg(rn), P.css("--digital"), 2);
      P.trace(c, f, xs, lg(rp), P.css("--ok"), 2);
      P.trace(c, f, xs, lg(rt), P.css("--analog"), 3);
      P.label(c, L + 8, 26, "NMOS", P.css("--digital")); P.label(c, L + 60, 26, "PMOS", P.css("--ok")); P.label(c, L + 112, 26, "transmission gate", P.css("--analog"));
      var rmax = Math.max.apply(null, fin), tau = rmax * s.ch, bits = 10;
      var tset = tau * Math.log(Math.pow(2, bits + 1));
      var dq = function (vs) { var vov = s.vdd - vs - s.vt; return vov > 0 ? s.wlcox * vov / 2 / s.ch : 0; };
      var dead = s.vdd - 2 * s.vt <= 0;
      out.innerHTML = "<div class='readout'><span>TG R<sub>on</sub>: <b>" + P.si(rmin, "Ω") + "</b> to <b>" + (isFinite(rmax) ? P.si(rmax, "Ω") : "∞") + "</b></span>" +
        "<span>worst τ = R<sub>on</sub>C = <b>" + P.si(tau, "s") + "</b></span><span>settle to 10 bits (½ LSB): <b>" + P.si(tset, "s") + "</b> = τ ln 2<sup>11</sup></span></div>" +
        "<div class='readout'><span>NMOS charge injection onto " + P.si(s.ch, "F") + ": <b>" + P.si(dq(0), "V") + "</b> at V<sub>S</sub> = 0, <b>" + P.si(dq(s.vdd / 2), "V") + "</b> at V<sub>DD</sub>/2</span></div>" +
        (dead ? "<div class='verdict bad'>V<sub>DD</sub> &lt; 2V<sub>T</sub>: in the middle of the range neither transistor conducts. Low-voltage designs need bootstrapped switches (A13).</div>"
              : "<p class='simnote'>An NMOS switch passes low voltages well and cannot pass anything above V<sub>DD</sub> − V<sub>T</sub>; a PMOS switch is the mirror image. In parallel they cover the whole range, and with k<sub>n</sub> = k<sub>p</sub> the gate's resistance is flat in the middle: 1/(k(V<sub>DD</sub> − 2V<sub>T</sub>)). The injected charge depends on V<sub>S</sub>, so it is a signal-dependent error, not just an offset: a bigger hold capacitor reduces it but slows the sampling.</p>");
    }
    var ctl = el("div", { class: "controls" }, [
      UI.slider("VDD", 0.8, 3.3, 0.05, s.vdd, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vdd = v; render(); }),
      UI.slider("VT (both)", 0.2, 0.8, 0.01, s.vt, function (v) { return v.toFixed(2) + " V"; }, function (v) { s.vt = v; render(); }),
      P.logSlider("kn", 0.1e-3, 20e-3, s.kn, function (v) { return P.si(v, "A/V²"); }, function (v) { s.kn = v; render(); }),
      P.logSlider("kp", 0.1e-3, 20e-3, s.kp, function (v) { return P.si(v, "A/V²"); }, function (v) { s.kp = v; render(); }),
      P.logSlider("hold C", 0.1e-12, 10e-12, s.ch, function (v) { return P.si(v, "F"); }, function (v) { s.ch = v; render(); }),
      P.logSlider("W L Cox", 1e-15, 100e-15, s.wlcox, function (v) { return P.si(v, "F"); }, function (v) { s.wlcox = v; render(); })
    ]);
    root.appendChild(cv);
    root.appendChild(ctl);
    root.appendChild(out);
    render();
    window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="switch"]').forEach(init);
  });
})();
