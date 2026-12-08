/* F03 · Slack as a timing diagram: register to register, input from another chip, output to another chip. */
(function () {
  "use strict";
  var el = UI.el;
  var KIND = {
    reg: { name: "register → register", s: [["T", "clock period", 5, 40, 0.5, 20.8], ["tco", "clock-to-Q", 0.2, 3, 0.1, 1.4], ["tmax", "logic + routing, slowest path", 0.5, 40, 0.5, 14], ["tmin", "logic + routing, fastest path", 0, 10, 0.1, 1.8], ["skew", "capture clock is later by (skew)", -4, 4, 0.1, 0], ["su", "setup time", 0, 3, 0.1, 0.8], ["ho", "hold time", 0, 2, 0.1, 0.2]],
      sdc: function (v) { return "create_clock -name clk -period " + v.T.toFixed(1) + " [get_ports clk]"; } },
    inp: { name: "input from a chip", s: [["T", "clock period", 5, 100, 0.5, 40], ["tmax", "chip's clock-to-output, slowest (+ wire)", 0, 40, 0.5, 8], ["tmin", "chip's clock-to-output, fastest (+ wire)", -2, 20, 0.5, 2], ["inmax", "pin → register, inside the FPGA", 0, 15, 0.1, 3.3], ["skew", "pin → clock of the register", 0, 12, 0.1, 5.8], ["su", "setup time", 0, 3, 0.1, 1.2], ["ho", "hold time", 0, 2, 0.1, 0]],
      sdc: function (v) { return "set_input_delay -clock clk -max " + v.tmax.toFixed(1) + " [get_ports d*]\nset_input_delay -clock clk -min " + v.tmin.toFixed(1) + " [get_ports d*]"; } },
    out: { name: "output to a chip", s: [["T", "clock period", 5, 100, 0.5, 20.8], ["tco", "clock-to-Q + pin, from the FPGA's clock edge", 1, 20, 0.1, 9], ["wire", "wire to the chip (later than the clock's wire by)", 0, 5, 0.1, 0.5], ["su", "chip's setup time", 0, 10, 0.1, 5], ["ho", "chip's hold time", 0, 5, 0.1, 1]],
      sdc: function (v) { return "set_output_delay -clock clk -max " + (v.su + v.wire).toFixed(1) + " [get_ports q*]     ;# setup + wire\nset_output_delay -clock clk -min " + (v.wire - v.ho).toFixed(1) + " [get_ports q*]    ;# wire - hold"; } }
  };
  function calc(k, v) {                         // data changes at [first, last]; must not change from "from" to "to" around the capture edge
    var first, last, cap = v.T, sk = v.skew || 0;
    if (k === "reg") { first = v.tco + Math.min(v.tmin, v.tmax); last = v.tco + v.tmax; }
    else if (k === "inp") { first = Math.min(v.tmin, v.tmax) + v.inmax; last = v.tmax + v.inmax; }
    else { first = last = v.tco + v.wire; }
    return { first: first, last: last, launch: 0, cap: cap + sk, old: sk, setup: cap + sk - v.su - last, hold: first - sk - v.ho, su: v.su, ho: v.ho };
  }
  function init(root) {
    var k = "reg", v = {}, ctl = el("div", { class: "controls" }), out = el("div");
    function build() {
      ctl.innerHTML = ""; v = {};
      KIND[k].s.forEach(function (s) { v[s[0]] = s[5]; ctl.appendChild(UI.slider(s[1], s[2], s[3], s[4], s[5], function (x) { return x.toFixed(1) + " ns"; }, function (x) { v[s[0]] = x; render(); })); });
      render();
    }
    function render() {
      var r = calc(k, v), W = 900, X0 = 120, span = Math.max(r.cap, r.last) * 1.18 + 1, t0 = -Math.max(1.5, -r.old + 1), sx = (W - X0 - 10) / (span - t0);
      function X(t) { return X0 + (t - t0) * sx; }
      function clock(y, off, lab) {
        var d = "M" + X0 + " " + (y + 24), n;
        for (n = -1; n < 3; n++) { var a = n * v.T + off, b = a + v.T / 2; if (a > span) break; if (a >= t0) d += " H" + X(a) + " V" + y; else if (b > t0) d = "M" + X0 + " " + y; if (b >= t0 && b < span) d += " H" + X(b) + " V" + (y + 24); }
        return '<path d="' + d + " H" + (W - 10) + '" class="w"/><text x="4" y="' + (y + 17) + '">' + lab + "</text>";
      }
      var lab = { reg: ["launch clock", "capture clock"], inp: ["clock at the pin", "at the register"], out: ["clk in the FPGA", "clk at the chip"] }[k];
      var okS = r.setup >= 0, okH = r.hold >= 0, y = 100;
      var h = clock(14, 0, lab[0]) + clock(56, r.old, lab[1]);
      h += '<rect x="' + X(r.cap - r.su) + '" y="' + (y - 6) + '" width="' + Math.max(1, r.su * sx) + '" height="44" class="' + (okS ? "winok" : "winbad") + '"/>';
      h += '<rect x="' + X(r.old) + '" y="' + (y - 6) + '" width="' + Math.max(1, r.ho * sx) + '" height="44" class="' + (okH ? "winok" : "winbad") + '"/>';
      var f = X(r.first), l = Math.max(X(r.last), f + 2);
      h += '<path class="d" d="M' + X0 + " " + y + " H" + f + " L" + l + " " + (y + 30) + " H" + (W - 10) + " M" + X0 + " " + (y + 30) + " H" + f + " L" + l + " " + y + " H" + (W - 10) + '"/><rect x="' + f + '" y="' + y + '" width="' + (l - f) + '" height="30" class="chg"/>';
      h += '<text x="4" y="' + (y + 20) + '">data</text><text x="' + (X0 + 8) + '" y="' + (y + 20) + '">old</text><text x="' + (W - 60) + '" y="' + (y + 20) + '">new</text>';
      [0].concat([r.cap]).forEach(function (t, i) { h += '<line x1="' + X(t) + '" x2="' + X(t) + '" y1="' + (i ? 50 : 8) + '" y2="' + (y + 60) + '" class="e"/>'; });
      h += '<text x="' + X(0) + '" y="' + (y + 74) + '" class="m">launch</text><text x="' + X(r.cap) + '" y="' + (y + 74) + '" class="m">capture</text>';
      var a = X(r.last), b = X(r.cap - r.su);
      h += '<line x1="' + a + '" x2="' + b + '" y1="' + (y + 50) + '" y2="' + (y + 50) + '" class="' + (okS ? "sok" : "sbad") + '"/><text x="' + (a + b) / 2 + '" y="' + (y + 45) + '" class="m">' + r.setup.toFixed(1) + "</text>";
      var fix = !okS && !okH ? "Both fail: there is no moment at which the data is stable long enough." :
        !okS ? "<b>Setup fails.</b> The data is too late. A slower clock would help, or a shorter path." :
        !okH ? "<b>Hold fails.</b> The new data comes so soon that it spoils the capture of the old. A slower clock does <i>not</i> help: move the period slider and see. " + (k === "inp" ? "Capture on the other clock edge, or delay the data." : "The path must be made longer, or the skew smaller.") : "Both are met.";
      out.innerHTML = '<svg class="slk" viewBox="0 0 ' + W + " " + (y + 82) + '" width="100%" role="img" aria-label="Timing diagram">' + h + "</svg>" +
        '<div class="readout"><span>setup slack <b>' + r.setup.toFixed(2) + " ns</b></span><span>hold slack <b>" + r.hold.toFixed(2) + " ns</b></span></div>" +
        '<div class="verdict ' + (okS && okH ? "ok" : "bad") + '">' + fix + '</div><pre class="mini">' + KIND[k].sdc(v) + "</pre>";
    }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg(Object.keys(KIND).map(function (x) { return [x, KIND[x].name]; }), k, function (x) { k = x; build(); })]));
    root.appendChild(out); root.appendChild(ctl); build();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="slack"]').forEach(init); });
})();
