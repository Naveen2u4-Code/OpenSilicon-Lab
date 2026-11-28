/* F01 · LUT explorer. A 4-input look-up table is 16 configuration bits and a tree of
   2:1 multiplexers. The inputs select one bit; the bits ARE the truth table. Pick a
   function or click bits, toggle the inputs, and read the INIT value that synthesis
   writes into the bitstream. */
(function () {
  "use strict";
  var el = UI.el;
  var SVGNS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  // index i = {d, c, b, a}: a is input I0 (LSB), d is I3, as in SB_LUT4 and Xilinx LUT4
  var PRESETS = [
    ["AND4", "a & b & c & d", function (a, b, c, d) { return a & b & c & d; }],
    ["OR4", "a | b | c | d", function (a, b, c, d) { return a | b | c | d; }],
    ["XOR4 (parity)", "a ^ b ^ c ^ d", function (a, b, c, d) { return a ^ b ^ c ^ d; }],
    ["2:1 MUX", "c ? b : a  (d unused)", function (a, b, c) { return c ? b : a; }],
    ["majority(a,b,c)", "ab | bc | ca  (d unused)", function (a, b, c) { return (a & b) | (b & c) | (c & a); }],
    ["a&b | c&d", "a & b | c & d", function (a, b, c, d) { return (a & b) | (c & d); }],
    ["constant 0", "0", function () { return 0; }]
  ];

  function init(root) {
    var cfg = new Array(16).fill(0), inp = [0, 0, 0, 0], name = "";
    function load(p) { for (var i = 0; i < 16; i++) cfg[i] = p[2](i & 1, (i >> 1) & 1, (i >> 2) & 1, (i >> 3) & 1); name = p[0] + ": " + p[1]; render(); }

    var chips = el("div", { class: "chips" });
    PRESETS.forEach(function (p) { chips.appendChild(el("button", { type: "button", class: "chip", text: p[0], onclick: function () { load(p); } })); });

    var bits = ["a", "b", "c", "d"].map(function (n, k) {
      return UI.bit({ label: n + " (I" + k + ")", key: n, value: 0, onchange: function (v) { inp[k] = v; render(); } });
    });
    var pic = s("svg", { viewBox: "0 0 560 360", class: "lutpic", role: "img", "aria-label": "4-input LUT as a multiplexer tree" });
    var info = el("div");

    function render() {
      var sel = inp[0] | (inp[1] << 1) | (inp[2] << 2) | (inp[3] << 3);
      while (pic.firstChild) pic.removeChild(pic.firstChild);
      var y0 = 14, dy = 21, x0 = 70;
      // configuration bits (SRAM cells), clickable
      for (var i = 0; i < 16; i++) {
        var y = y0 + i * dy, on = i === sel;
        var g = s("g", { class: "lutcell" + (on ? " on" : ""), style: "cursor:pointer" });
        g.appendChild(s("text", { x: 4, y: y + 5, class: "lutidx" }, "dcba=" + ((i >> 3) & 1) + ((i >> 2) & 1) + ((i >> 1) & 1) + (i & 1)));
        g.appendChild(s("rect", { x: x0, y: y - 8, width: 22, height: 17, rx: 3 }));
        g.appendChild(s("text", { x: x0 + 11, y: y + 5, "text-anchor": "middle", class: "lutbit" }, String(cfg[i])));
        (function (k) { g.addEventListener("click", function () { cfg[k] ^= 1; name = "custom"; render(); }); })(i);
        pic.appendChild(g);
      }
      // mux tree: level L has 16 >> (L+1) muxes, select = input L
      var prev = [];
      for (i = 0; i < 16; i++) prev.push({ x: x0 + 22, y: y0 + i * dy, act: i === sel });
      var xs = [150, 250, 350, 450];
      for (var L = 0; L < 4; L++) {
        var next = [], sbit = inp[L];
        for (var m = 0; m < prev.length / 2; m++) {
          var p0 = prev[2 * m], p1 = prev[2 * m + 1];
          var cy = (p0.y + p1.y) / 2, h = Math.max(14, (p1.y - p0.y) * 0.55), x = xs[L];
          var act = p0.act || p1.act;
          [p0, p1].forEach(function (p, k) {
            var used = act && ((k === 1) === !!sbit);
            pic.appendChild(s("path", { d: "M" + p.x + " " + p.y + " H" + (x - 12) + " V" + (cy + (k ? h / 3 : -h / 3)) + " H" + x, class: "lutw" + (used ? " on" : "") }));
          });
          pic.appendChild(s("path", { d: "M" + x + " " + (cy - h / 2) + " L" + (x + 18) + " " + (cy - h / 4) + " L" + (x + 18) + " " + (cy + h / 4) + " L" + x + " " + (cy + h / 2) + " Z", class: "lutmux" + (act ? " on" : "") }));
          next.push({ x: x + 18, y: cy, act: act });
        }
        pic.appendChild(s("text", { x: xs[L] + 9, y: 352, "text-anchor": "middle", class: "lutsel" + (sbit ? " on" : "") }, "abcd"[L] + "=" + sbit));
        prev = next;
      }
      var out = cfg[sel];
      pic.appendChild(s("path", { d: "M" + prev[0].x + " " + prev[0].y + " H530", class: "lutw on" }));
      pic.appendChild(s("text", { x: 534, y: prev[0].y + 5, class: "lutout" }, "y=" + out));

      var hex = 0; for (i = 0; i < 16; i++) hex |= cfg[i] << i;
      var hx = ("000" + hex.toString(16).toUpperCase()).slice(-4);
      var ones = cfg.reduce(function (a, b) { return a + b; }, 0);
      var used = [0, 1, 2, 3].filter(function (k) {
        for (var j = 0; j < 16; j++) if (cfg[j] !== cfg[j ^ (1 << k)]) return true;
        return false;
      }).map(function (k) { return "abcd"[k]; });
      info.innerHTML =
        "<div class='readout'><span>function: <b>" + name + "</b></span><span>inputs dcba = " + inp[3] + inp[2] + inp[1] + inp[0] + " select bit " + sel + "</span><span>y = <b>" + out + "</b></span></div>" +
        "<pre class='mini'>// iCE40, as Yosys writes it:\nSB_LUT4 #(.LUT_INIT(16'h" + hx + ")) u (.I0(a), .I1(b), .I2(c), .I3(d), .O(y));\n// Xilinx 7-series:\nLUT4 #(.INIT(16'h" + hx + ")) u (.I0(a), .I1(b), .I2(c), .I3(d), .O(y));</pre>" +
        "<div class='readout'><span>" + ones + " of 16 bits are 1</span><span>inputs the function really depends on: <b>" + (used.join(", ") || "none") + "</b></span></div>" +
        (used.length < 4 ? "<div class='verdict ok'>This function ignores " + (4 - used.length) + " input(s). The LUT still costs the same: one LUT4 implements <i>any</i> function of up to 4 inputs, in the same delay.</div>"
                         : "<div class='verdict ok'>Any of the 2<sup>16</sup> = 65,536 functions of 4 inputs fits in one LUT4, with the same delay. Synthesis only has to find the 16 bits.</div>");
    }
    var bar = el("div", { class: "simbar" }, bits);
    root.appendChild(chips);
    root.appendChild(bar);
    root.appendChild(pic);
    root.appendChild(info);
    load(PRESETS[4]);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="lut"]').forEach(init);
  });
})();
