/* D09 · Baud-rate generation and 16x oversampling.
   Top: the baud rate a clock divider can really produce, for an integer divider and for the
   fractional (phase-accumulator) generator used in the lab.
   Bottom: a transmitter whose baud rate is off by e %. The receiver detects the start edge on a
   16x tick, then samples every bit at its middle by its own clock. The error adds up over the
   frame; when a sample point slides into the neighbouring bit, the byte is wrong. */
(function () {
  "use strict";
  var el = UI.el;
  var CLKS = [12e6, 16e6, 25e6, 48e6, 50e6, 100e6];
  var BAUDS = [9600, 19200, 57600, 115200, 230400, 460800, 921600, 1000000];

  function rows(f, b) {
    var d16 = Math.max(1, Math.round(f / (16 * b))), b16 = f / (16 * d16);
    var d1 = Math.max(1, Math.round(f / b)), b1 = f / d1;
    var inc = Math.round(16 * b * 65536 / f), bf = inc * f / 65536 / 16;
    return [
      ["integer divider, 16x tick", "DIV = " + d16, b16],
      ["integer divider, no oversampling", "DIV = " + d1, b1],
      ["16-bit phase accumulator, 16x", "INC = " + inc, inc > 0 && inc < 65536 ? bf : NaN]
    ];
  }

  function init(root) {
    var f = 12e6, b = 115200, e = 0, byte = 0x55;
    var bar = el("div", { class: "simbar" }), tbl = el("div", { class: "ttwrap" });
    function sel(label, items, val, fmt, set) {
      var s = el("select", { "aria-label": label, onchange: function (ev) { set(+ev.target.value); render(); } });
      items.forEach(function (it) { s.appendChild(el("option", { value: it, text: fmt(it), selected: it === val })); });
      return el("label", { class: "incheck" }, [label + " ", s]);
    }
    bar.appendChild(sel("clock", CLKS, f, function (v) { return v / 1e6 + " MHz"; }, function (v) { f = v; }));
    bar.appendChild(sel("baud", BAUDS, b, String, function (v) { b = v; }));
    var bar2 = el("div", { class: "simbar" });
    var sl = UI.slider("transmitter baud error", -8, 8, 0.5, 0, function (v) { return (v > 0 ? "+" : "") + v.toFixed(1) + " %"; }, function (v) { e = v; render(); });
    bar2.appendChild(sl);
    var byteIn = el("input", { type: "text", value: "55", size: 4, "aria-label": "byte" });
    byteIn.addEventListener("input", function () { var v = parseInt(byteIn.value, 16); if (!isNaN(v)) { byte = v & 255; render(); } });
    bar2.appendChild(el("label", { class: "incheck" }, ["byte (hex) ", byteIn]));
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" });
    root.appendChild(bar); root.appendChild(tbl); root.appendChild(bar2); root.appendChild(canvas); root.appendChild(info);

    function render() {
      var h = "<table class='tt'><tr><th>method</th><th>setting</th><th>actual baud</th><th>error</th></tr>";
      rows(f, b).forEach(function (r) {
        var err = (r[2] - b) / b * 100, ok = Math.abs(err) <= 2;
        h += "<tr class='" + (isNaN(err) ? "diff" : ok ? "one" : "diff") + "'><td style='text-align:left'>" + r[0] + "</td><td>" + r[1] + "</td><td>" +
          (isNaN(r[2]) ? "out of range" : r[2].toFixed(0)) + "</td><td>" + (isNaN(err) ? "-" : (err >= 0 ? "+" : "−") + Math.abs(err).toFixed(Math.abs(err) < 0.1 ? 3 : 2) + " %") + "</td></tr>";
      });
      tbl.innerHTML = h + "</table>";

      // frame: start, 8 data bits, stop. TX bit time = 1 + e/100 (in receiver bit times).
      var tb = 1 + e / 100, R = 32, N = 12, bits = [0];
      for (var i = 0; i < 8; i++) bits.push((byte >> i) & 1);
      bits.push(1);
      var t0 = 1, det = t0 + 1 / 32;                   // start edge at t=1; detected half a tick later on average
      var tx = [], smp = [], lab = [], got = 0, bad = [], stopOk = true;
      var points = []; for (i = 0; i < 10; i++) points.push(det + (i + 0.5));   // receiver samples each bit middle
      for (var k = 0; k < N * R; k++) {
        var t = k / R, bi = Math.floor((t - t0) / tb);
        tx.push(t < t0 || bi > 9 ? 1 : bits[bi]);
        lab.push(t < t0 || bi > 9 ? "" : bi === 0 ? "S" : bi === 9 ? "stop" : "D" + (bi - 1));
        smp.push(0);
      }
      points.forEach(function (p, j) {
        var k = Math.round(p * R), seen = Math.floor((p - t0) / tb), ok = seen === j;
        if (k < smp.length) smp[k] = ok ? 1 : "x";
        if (!ok) bad.push(j === 0 ? "start" : j === 9 ? "stop" : "D" + (j - 1));
        var v = seen >= 0 && seen <= 9 ? bits[seen] : 1;
        if (j >= 1 && j <= 8) got |= v << (j - 1);
        if (j === 9) stopOk = v === 1;
      });
      var edges = []; for (i = 0; i <= N; i++) edges.push(i * R);
      Wave.draw(canvas, [
        { name: "TX line", values: tx },
        { name: "field", values: lab, bus: true },
        { name: "RX samples", values: smp }
      ], { edges: edges, rowH: 30, labelW: 86 });
      var margin = (0.5 - 1 / 16) / 9.5 * 100;   // worst-case start detection: one tick late
      info.innerHTML = "<span>sent <b>0x" + byte.toString(16).toUpperCase().padStart(2, "0") + "</b>, received <b>0x" + got.toString(16).toUpperCase().padStart(2, "0") + "</b>" +
        (got === byte && stopOk ? " ✓" : " <b style='color:#d64545'>wrong</b>") + (stopOk ? "" : ", <b style='color:#d64545'>framing error</b> (stop bit sampled low)") + "</span>" +
        "<span>last sample (stop bit) lands " + ((points[9] - t0) / tb - 9).toFixed(2) + " bit into the stop bit (0.5 is the centre)</span>" +
        "<span>guaranteed limit ±" + margin.toFixed(1) + " % (start edge found up to one tick late) (the lab measures ±5 % passing, ±6 % failing)</span>" +
        (bad.length ? "<span>samples in the wrong bit: " + bad.join(", ") + "</span>" : "");
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="baud"]').forEach(init); });
})();
