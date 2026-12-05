/* RF · link budget and range.
   Path loss: free space to 1 m, then a log-distance model with exponent n:
     PL(d) = 20 log10(4 pi (1 m) / lambda) + 10 n log10(d / 1 m)      (n = 2 is free space)
   Received power  Prx = Ptx + Gt + Gr - PL(d) - extra losses
   Sensitivity     Pmin = -174 + 10 log10(B) + NF + SNRmin
   Range: the distance where Prx = Pmin + fade margin. */
(function () {
  "use strict";
  var el = UI.el, P = Plot, C = 3e8;
  var PRESETS = {
    ble: { name: "BLE 1M", pt: 0, gant: 0, f: 2.44e9, b: 1e6, nf: 8, snr: 12, n: 2, loss: 0 },
    wifi: { name: "Wi-Fi 2.4 GHz, MCS0", pt: 20, gant: 4, f: 2.437e9, b: 20e6, nf: 6, snr: 4, n: 3, loss: 10 },
    lora: { name: "LoRa SF12, 125 kHz", pt: 14, gant: 4, f: 868e6, b: 125e3, nf: 6, snr: -20, n: 2.7, loss: 0 },
    mmw: { name: "60 GHz point-to-point", pt: 10, gant: 50, f: 60e9, b: 2e9, nf: 8, snr: 5, n: 2, loss: 0 }
  };

  function init(root) {
    var s = Object.assign({ d: 100, fade: 10 }, PRESETS.ble);
    var cv = el("canvas", { class: "plotcanvas", style: "height:300px" }), out = el("div"), ctl = el("div", { class: "controls" });
    var sliders = {};

    function pl(d) { var lam = C / s.f; return 20 * Math.log10(4 * Math.PI / lam) + 10 * s.n * Math.log10(Math.max(d, 1)); }
    function render() {
      var sens = -174 + 10 * Math.log10(s.b) + s.nf + s.snr;
      var prx = function (d) { return s.pt + s.gant - pl(d) - s.loss; };
      var need = sens + s.fade;
      var range = Math.pow(10, (s.pt + s.gant - s.loss - need - 20 * Math.log10(4 * Math.PI * s.f / C)) / (10 * s.n));
      var ds = P.logspace(1, 1e5, 300), ys = ds.map(prx);
      var g = P.setup(cv), c = g.c, L = 60, w = g.W - L - 16;
      var lo = Math.min(sens - 20, Math.min.apply(null, ys)), hi = Math.max.apply(null, ys) + 10;
      var f = P.frame(c, { x: L, y: 12, w: w, h: 250 }, { xr: [1, 1e5], xlog: true, yr: [lo, hi], xlabel: "distance (m)", ylabel: "received power (dBm)",
        xfmt: function (v) { return v >= 1000 ? v / 1000 + " km" : v + " m"; }, yfmt: function (v) { return v.toFixed(0); } });
      P.trace(c, f, ds, ys, P.css("--rf") || P.css("--analog"), 2.6);
      P.hline(c, f, sens, P.css("--warn"), []);
      P.hline(c, f, need, P.css("--ok"));
      if (range > 1 && range < 1e5) P.vline(c, f, range, P.css("--ink-3"));
      P.dot(c, f, s.d, prx(s.d), P.css("--ink"), 5);
      P.label(c, L + w - 8, 28, "received power", P.css("--rf") || P.css("--analog"), "right");
      P.label(c, L + w - 8, 44, "sensitivity", P.css("--warn"), "right");
      P.label(c, L + w - 8, 60, "sensitivity + fade margin", P.css("--ok"), "right");
      var m = prx(s.d) - sens;
      out.innerHTML = "<div class='readout'>" +
        "<span>path loss at " + (s.d >= 1000 ? (s.d / 1000).toPrecision(3) + " km" : s.d.toPrecision(3) + " m") + " = <b>" + pl(s.d).toFixed(1) + " dB</b></span>" +
        "<span>received = <b>" + prx(s.d).toFixed(1) + " dBm</b></span>" +
        "<span>sensitivity = −174 + " + (10 * Math.log10(s.b)).toFixed(1) + " + " + s.nf + " + (" + s.snr + ") = <b>" + sens.toFixed(1) + " dBm</b></span>" +
        "<span>link margin = <b style='color:var(" + (m >= s.fade ? "--ok" : "--warn") + ")'>" + m.toFixed(1) + " dB</b></span>" +
        "<span>range with " + s.fade + " dB fade margin = <b>" + (range >= 1000 ? (range / 1000).toPrecision(3) + " km" : range.toPrecision(3) + " m") + "</b></span></div>" +
        "<p class='simnote'>" + (s.n > 2.05 ? "With n = " + s.n.toFixed(1) + " each tenfold distance costs " + (10 * s.n).toFixed(0) + " dB instead of 20 dB in free space, so the range shrinks quickly." : "Free space: every tenfold distance costs 20 dB, so 6 dB more margin doubles the range.") +
        " LoRa reaches kilometres with 14 dBm because it decodes signals 20 dB <i>below</i> the noise in a narrow channel; the 60 GHz link needs 50 dB of antenna gain to cover its far larger path loss and noise bandwidth.</p>";
    }
    function slider(key, label, lo, hi, step, fmt) {
      var sl = UI.slider(label, lo, hi, step, s[key], fmt, function (v) { s[key] = v; render(); });
      sliders[key] = sl; ctl.appendChild(sl);
    }
    function sync() { for (var k in sliders) { sliders[k].input.value = s[k]; sliders[k].refresh(); } fsl.setValue(s.f); bsl.setValue(s.b); }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg(Object.keys(PRESETS).map(function (k) { return [k, PRESETS[k].name]; }), "ble", function (k) {
      Object.assign(s, PRESETS[k]); sync(); render();
    })]));
    root.appendChild(cv);
    slider("pt", "transmit power (dBm)", -20, 40, 1, function (v) { return v.toFixed(0); });
    slider("gant", "antenna gains Gt + Gr (dBi)", -10, 60, 1, function (v) { return v.toFixed(0); });
    var fsl = P.logSlider("frequency", 1e8, 1e11, s.f, function (v) { return P.si(v, "Hz"); }, function (v) { s.f = v; render(); }); ctl.appendChild(fsl);
    var bsl = P.logSlider("channel bandwidth", 1e4, 4e9, s.b, function (v) { return P.si(v, "Hz"); }, function (v) { s.b = v; render(); }); ctl.appendChild(bsl);
    slider("nf", "receiver NF (dB)", 0, 15, 0.5, function (v) { return v.toFixed(1); });
    slider("snr", "required SNR (dB)", -25, 30, 1, function (v) { return v.toFixed(0); });
    slider("n", "path-loss exponent n", 1.6, 4.5, 0.1, function (v) { return v.toFixed(1); });
    slider("loss", "walls, body, cable (dB)", 0, 40, 1, function (v) { return v.toFixed(0); });
    slider("fade", "fade margin (dB)", 0, 30, 1, function (v) { return v.toFixed(0); });
    var dsl = P.logSlider("distance", 1, 1e5, s.d, function (v) { return v >= 1000 ? (v / 1000).toPrecision(3) + " km" : v.toPrecision(3) + " m"; }, function (v) { s.d = v; render(); }); ctl.appendChild(dsl);
    root.appendChild(ctl); root.appendChild(out);
    render(); window.addEventListener("resize", render);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="rf-link"]').forEach(init);
  });
})();
