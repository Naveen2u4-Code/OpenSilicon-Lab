/* F04 · Configuration explorer: how long does the FPGA take to load its bitstream, by which
   path, and does it meet the time the system allows? Bitstream sizes: iCE40 UP5K measured in
   the lab (icepack output); Artix-7 from Xilinx UG470, table 1-1. */
(function () {
  "use strict";
  var el = UI.el;
  var DEV = {
    up5k: { name: "iCE40 UP5K (the lab)", bits: 104090 * 8, modes: ["spi1", "slave"] },
    a35: { name: "Artix-7 XC7A35T", bits: 17536096, modes: ["spi1", "spi2", "spi4", "smap8", "smap16", "jtag"] },
    a100: { name: "Artix-7 XC7A100T", bits: 30606304, modes: ["spi1", "spi2", "spi4", "smap8", "smap16", "jtag"] }
  };
  var MODE = {
    spi1: ["Master SPI ×1: the FPGA reads its own flash", 1, 66],
    spi2: ["Master SPI ×2 (dual)", 2, 66],
    spi4: ["Master SPI ×4 (quad)", 4, 66],
    smap8: ["Slave SelectMAP ×8: a processor writes it", 8, 100],
    smap16: ["Slave SelectMAP ×16", 16, 100],
    slave: ["SPI slave: a host writes it (iceprog -S)", 1, 25],
    jtag: ["JTAG from a cable (openFPGALoader, Vivado)", 1, 30]
  };
  function init(root) {
    var o = { dev: "a35", mode: "spi1", f: 3, comp: 0 }, out = el("div"), modeBox = el("div"), fsl;
    function fmt(ms) { return ms < 1 ? (ms * 1000).toFixed(0) + " µs" : ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : ms.toFixed(1) + " ms"; }
    function render() {
      var d = DEV[o.dev], m = MODE[o.mode], f = Math.min(o.f, m[2]);
      var bits = d.bits * (o.comp ? 0.55 : 1), t = bits / (f * 1e6 * m[1]) * 1000;  // ms
      var W = 900, X0 = 10, sx = (W - 20) / Math.max(120, t * 1.1);
      function X(ms) { return X0 + ms * sx; }
      var ax = "";
      var range = Math.max(120, t * 1.1), stepMs = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter(function (x) { return x >= range / 8; })[0] || 10000;
      for (var a = 0; a <= range; a += stepMs) ax += "<text class='il-ax' x='" + Math.max(X(a), 14) + "' y='70'>" + (stepMs >= 1000 ? a / 1000 + " s" : a + " ms") + "</text>";
      out.innerHTML = "<svg class='slk' viewBox='0 0 " + W + " 78' width='100%' role='img' aria-label='Configuration time against the 100 ms that PCIe allows'>" +
        "<rect class='cf-bar' x='" + X0 + "' y='14' width='" + Math.max(2, t * sx) + "' height='30' rx='4'/><text x='" + (X0 + 6) + "' y='34' class='cf-t'>" + fmt(t) + "</text>" +
        "<line class='il-trig' x1='" + X(100) + "' x2='" + X(100) + "' y1='4' y2='54'/><text class='il-ax' x='" + X(100) + "' y='10'>100 ms</text>" + ax + "</svg>" +
        "<div class='readout'><span>bitstream <b>" + (bits / 8 / 1024).toFixed(0) + " KiB" + (o.comp ? " (compressed)" : "") + "</b></span><span>clock <b>" + f + " MHz</b> × <b>" + m[1] + "</b> bit" + (m[1] > 1 ? "s" : "") + "</span><span>load time <b>" + fmt(t) + "</b></span></div>" +
        "<div class='verdict " + (t <= 100 ? "ok" : "warnv") + "'>" + (t > 100 ? "<b>Too slow for a PCIe card.</b> A PCIe device must answer about 100 ms after the system releases reset, so its FPGA must be loaded by then. Use more data lines, a faster clock, compression, or load a small first stage at once and the rest later (Xilinx calls it tandem configuration)." :
          o.dev === "up5k" ? "A small FPGA loads in a blink. Note that the size does not depend on your design: an iCE40 bitstream is always the whole chip, 104 090 bytes for the UP5K, whether you use 40 cells (blink.sv) or 544 (top.sv)." :
          "Fast enough even for the 100 ms rule. The power-on reset and the start-up sequence add a few milliseconds more; the data sheet gives them.") + "</div>";
      if (f < o.f) out.appendChild(el("div", { class: "simnote", text: "This path is limited to " + m[2] + " MHz here (check the data sheets of the FPGA and the flash)." }));
    }
    function modes() {
      modeBox.innerHTML = "";
      if (DEV[o.dev].modes.indexOf(o.mode) < 0) o.mode = DEV[o.dev].modes[0];
      modeBox.appendChild(UI.seg(DEV[o.dev].modes.map(function (k) { return [k, MODE[k][0]]; }), o.mode, function (v) { o.mode = v; render(); }));
    }
    root.appendChild(el("div", { class: "simbar" }, [UI.seg(Object.keys(DEV).map(function (k) { return [k, DEV[k].name]; }), o.dev, function (v) { o.dev = v; modes(); render(); }),
      el("label", { class: "ck" }, [el("input", { type: "checkbox", onchange: function (e) { o.comp = e.target.checked ? 1 : 0; render(); } }), "compress (a half-empty design)"])]));
    root.appendChild(modeBox);
    root.appendChild(out);
    var CL = [1, 3, 6, 12, 25, 33, 50, 66, 100];
    fsl = UI.slider("configuration clock", 0, CL.length - 1, 1, 1, function (v) { return CL[v] + " MHz"; }, function (v) { o.f = CL[v]; render(); });
    root.appendChild(el("div", { class: "controls" }, [fsl]));
    modes(); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="config"]').forEach(init); });
})();
