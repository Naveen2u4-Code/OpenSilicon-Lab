/* F04 · The JTAG TAP: walk the 16-state controller with TMS, shift the instruction and data
   registers, and watch the IDCODE come out of TDO. The model is the lab's rtl/jtag_tap.sv. */
(function () {
  "use strict";
  var el = UI.el;
  var IDCODE = 0x1F04CF03;
  // name, short label, x, y, next on TMS=0, next on TMS=1
  var S = {
    TLR: ["Test-Logic-Reset", "TLR", 70, 34, "RTI", "TLR"],
    RTI: ["Run-Test/Idle", "RTI", 70, 104, "RTI", "SDR"],
    SDR: ["Select-DR-Scan", "Sel-DR", 250, 104, "CDR", "SIR"],
    CDR: ["Capture-DR", "Cap-DR", 250, 164, "SHD", "E1D"],
    SHD: ["Shift-DR", "Shift-DR", 250, 224, "SHD", "E1D"],
    E1D: ["Exit1-DR", "Exit1-DR", 250, 284, "PDR", "UDR"],
    PDR: ["Pause-DR", "Pause-DR", 250, 344, "PDR", "E2D"],
    E2D: ["Exit2-DR", "Exit2-DR", 250, 404, "SHD", "UDR"],
    UDR: ["Update-DR", "Upd-DR", 250, 464, "RTI", "SDR"],
    SIR: ["Select-IR-Scan", "Sel-IR", 440, 104, "CIR", "TLR"],
    CIR: ["Capture-IR", "Cap-IR", 440, 164, "SHI", "E1I"],
    SHI: ["Shift-IR", "Shift-IR", 440, 224, "SHI", "E1I"],
    E1I: ["Exit1-IR", "Exit1-IR", 440, 284, "PIR", "UIR"],
    PIR: ["Pause-IR", "Pause-IR", 440, 344, "PIR", "E2I"],
    E2I: ["Exit2-IR", "Exit2-IR", 440, 404, "SHI", "UIR"],
    UIR: ["Update-IR", "Upd-IR", 440, 464, "RTI", "SDR"]
  };
  var INSTR = { 1: ["IDCODE", 32], 15: ["BYPASS", 1], 8: ["ILA_CTRL", 34], 9: ["ILA_DATA", 16], 10: ["ILA_STATUS", 16] };
  function instr(ir) { return INSTR[ir] || ["(unused: BYPASS-like, reads 0)", 1]; }
  function hex(bits) {                     // bits[0] is the first bit shifted = least significant
    var v = 0n;
    for (var i = bits.length - 1; i >= 0; i--) v = v * 2n + BigInt(bits[i]);
    return "0x" + v.toString(16).padStart(Math.ceil(bits.length / 4), "0");
  }

  function init(root) {
    var m, hist, tdi = 0, queue = [], timer = null, say = "";
    function reset() {
      m = { st: "TLR", ir: 1, irsr: [0, 0, 0, 0], dr: [], inbits: [], outbits: [], last: null, tcks: 0 };
      hist = [];
    }
    function tdoNow() {                    // the value on TDO, set by the last falling edge
      if (m.st === "SHI") return m.irsr[0];
      if (m.st === "SHD") return m.dr.length ? m.dr[0] : 0;
      return null;                          // not driven
    }
    function capture() {
      var n = instr(m.ir)[1], v = m.ir === 1 ? IDCODE : m.ir === 10 ? 0x7d04 : 0;
      m.dr = [];
      for (var i = 0; i < n; i++) m.dr.push(i < 32 ? (v >>> i) & 1 : 0);
    }
    function tck(tms) {
      var out = tdoNow(), st = m.st;
      if (st === "CIR") m.irsr = [1, 0, 0, 0];
      if (st === "SHI") { m.irsr.shift(); m.irsr.push(tdi); m.inbits.push(tdi); m.outbits.push(out); }
      if (st === "CDR") capture();
      if (st === "SHD") { m.dr.shift(); m.dr.push(tdi); m.inbits.push(tdi); m.outbits.push(out); }
      if (st === "UIR") m.ir = m.irsr[0] + 2 * m.irsr[1] + 4 * m.irsr[2] + 8 * m.irsr[3];
      var nx = S[st][tms ? 5 : 4];
      if (nx === "TLR") m.ir = 1;
      if (nx === "CIR" || nx === "CDR") { m.inbits = []; m.outbits = []; }
      if ((st === "SHI" || st === "SHD") && nx !== st) {
        var reg = st === "SHI" ? "IR" : instr(m.ir)[0];
        m.last = reg + ": " + m.outbits.length + " bits shifted. In on TDI " + hex(m.inbits) + ", out on TDO <b>" + hex(m.outbits) + "</b>";
      }
      hist.push({ tms: tms, tdi: tdi, tdo: out, st: S[st][1] });
      if (hist.length > 48) hist.shift();
      m.st = nx; m.tcks++;
    }

    var svg = el("div"), regs = el("div"), wave = el("div"), note = el("div");
    function node(k) {
      var s = S[k], cur = m.st === k, n0 = S[m.st][4] === k, n1 = S[m.st][5] === k;
      var cls = cur ? "cur" : n0 && n1 ? "nx" : n0 ? "n0" : n1 ? "n1" : "";
      var t = "<g class='tp-n " + cls + "' data-k='" + k + "'><rect x='" + (s[2] - 54) + "' y='" + (s[3] - 15) + "' width='108' height='30' rx='15'/><text x='" + s[2] + "' y='" + (s[3] + 4) + "'>" + s[1] + "</text></g>";
      if (n0 && !cur) t += "<text class='tp-lab l0' x='" + (s[2] + 60) + "' y='" + (s[3] - 10) + "'>0</text>";
      if (n1 && !cur) t += "<text class='tp-lab l1' x='" + (s[2] + 60) + "' y='" + (s[3] + 18) + "'>1</text>";
      return t;
    }
    function edges() {
      var t = "";
      Object.keys(S).forEach(function (k) {
        [4, 5].forEach(function (j) {
          var a = S[k], b = S[a[j]];
          if (a[j] === k) return;
          var dx = Math.abs(a[2] - b[2]), dy = Math.abs(a[3] - b[3]);
          if (!((dx === 0 && dy === 60) || (dy === 0 && dx <= 190) || (dx === 0 && dy === 70))) return;   // neighbours only
          t += "<line class='tp-e" + (j === 5 ? " one" : "") + "' x1='" + a[2] + "' y1='" + a[3] + "' x2='" + b[2] + "' y2='" + b[3] + "'/>";
        });
      });
      return t;
    }
    function render() {
      var s = S[m.st];
      svg.innerHTML = "<svg class='tp-svg' viewBox='0 0 560 500' width='100%' role='img' aria-label='JTAG TAP state diagram, current state " + s[0] + "'>" +
        edges() + Object.keys(S).map(node).join("") +
        "<text class='tp-col' x='250' y='76'>DR column</text><text class='tp-col' x='440' y='76'>IR column</text><text class='tp-col' x='250' y='494'>(Update → Run-Test/Idle or Select-DR)</text></svg>";
      var dn = instr(m.ir), drbits = m.dr.length ? m.dr.slice().reverse().join("") : "—";
      regs.innerHTML = "<div class='readout'><span>state <b>" + s[0] + "</b></span><span>TMS=0 → <b class='c0'>" + S[s[4]][0] + "</b></span><span>TMS=1 → <b class='c1'>" + S[s[5]][0] + "</b></span><span>TCK cycles <b>" + m.tcks + "</b></span></div>" +
        "<div class='readout'><span>instruction <b>" + m.ir.toString(2).padStart(4, "0") + " = " + dn[0] + "</b></span><span>IR shift register <b>" + m.irsr.slice().reverse().join("") + "</b></span>" +
        "<span>data register <b>" + dn[0] + "</b>, " + dn[1] + " bit" + (dn[1] > 1 ? "s" : "") + ": <b class='tp-dr'>" + drbits + "</b></span></div>" +
        (m.last ? "<div class='verdict ok'>" + m.last + "</div>" : "") + (say ? "<div class='verdict warnv'>" + say + "</div>" : "");
      var W = 900, n = Math.max(hist.length, 1), dx = (W - 60) / 48, h = "";
      function row(y, lab, f) {
        var d = "", x = 50;
        hist.forEach(function (c, i) {
          var v = f(c, i);
          var yy = v === null ? y + 9 : v ? y : y + 18;
          d += (i ? "L" : "M") + x + " " + yy + " H" + (x + dx);
          x += dx;
        });
        return "<text x='4' y='" + (y + 14) + "'>" + lab + "</text>" + (d ? "<path class='w' d='" + d + "'/>" : "");
      }
      var tckp = "";
      hist.forEach(function (c, i) { var x = 50 + i * dx; tckp += (i ? "L" : "M") + x + " 28 H" + (x + dx / 2) + " V10 H" + (x + dx) + " V28"; });
      h += "<text x='4' y='24'>TCK</text><path class='w' d='" + tckp + "'/>";
      h += row(40, "TMS", function (c) { return c.tms; }) + row(70, "TDI", function (c) { return c.tdi; }) + row(100, "TDO", function (c) { return c.tdo; });
      hist.forEach(function (c, i) { if (i % 2 === 0 || dx > 30) h += "<text class='tp-st' x='" + (50 + i * dx + dx / 2) + "' y='140' transform='rotate(-50 " + (50 + i * dx + dx / 2) + " 140)'>" + c.st + "</text>"; });
      wave.innerHTML = "<svg class='slk tp-w' viewBox='0 0 " + W + " 190' width='100%' role='img' aria-label='TCK, TMS, TDI and TDO waveforms'>" + h + "</svg>";
      note.textContent = hist.length ? "Each column is one TCK cycle. TMS and TDI are sampled on the rising edge; TDO is the bit the TAP put out on the falling edge before it. The label is the state during that cycle." : "Press TMS = 0 or TMS = 1 to clock the TAP once (keys 0 and 1; D flips TDI).";
    }
    function step(tms) { tck(tms); render(); }
    function play(seq, msg) {
      if (timer) clearInterval(timer);
      queue = seq.slice(); say = msg || "";
      timer = setInterval(function () {
        if (!queue.length) { clearInterval(timer); timer = null; render(); return; }
        var q = queue.shift();
        if (typeof q === "object") { tdi = q[1]; tdiBtn.set(tdi, true); q = q[0]; }
        step(q);
      }, 70);
    }
    function scan(isIr, bits) {          // from Run-Test/Idle, back to Run-Test/Idle
      var s = isIr ? [1, 1, 0, 0] : [1, 0, 0];
      bits.forEach(function (b, i) { s.push([i === bits.length - 1 ? 1 : 0, b]); });
      return s.concat([1, 0]);
    }
    function bitsOf(v, n) { var b = []; for (var i = 0; i < n; i++) b.push((v >> i) & 1); return b; }
    var tdiBtn = UI.bit({ label: "TDI", value: 0, key: "d", onchange: function (v) { tdi = v; render(); } });
    var bar = el("div", { class: "simbar" }, [
      el("button", { type: "button", class: "btn", text: "TCK, TMS = 0", onclick: function () { step(0); } }),
      el("button", { type: "button", class: "btn", text: "TCK, TMS = 1", onclick: function () { step(1); } }),
      tdiBtn,
      el("button", { type: "button", class: "btn small", text: "Reset: TMS = 1 five times", onclick: function () { play([1, 1, 1, 1, 1, 0], "Five TCKs with TMS = 1 reach Test-Logic-Reset from any state, without knowing where you were. The instruction becomes IDCODE."); } }),
      el("button", { type: "button", class: "btn small", text: "Read IDCODE", onclick: function () { play([1, 1, 1, 1, 1, 0].concat(scan(false, bitsOf(0, 32))), "Reset, then one DR scan of 32 bits. This is the first thing OpenOCD does with every chain."); } }),
      el("button", { type: "button", class: "btn small", text: "IR = BYPASS, then 8 bits", onclick: function () { play(scan(true, bitsOf(15, 4)).concat(scan(false, bitsOf(0xA5, 8))), "A5 goes in on TDI and comes out one bit late: BYPASS is a single flip-flop, which first gives the 0 it captured."); } }),
      el("button", { type: "button", class: "btn small", text: "Read ILA_STATUS", onclick: function () { play(scan(true, bitsOf(10, 4)).concat(scan(false, bitsOf(0, 16))), "IR = 1010 selects the logic analyzer's status register. 0x7d04: state 4 (done), trigger at address 0x7d. The values are the ones the lab's testbench read."); } }),
      el("button", { type: "button", class: "btn small", text: "Clear", onclick: function () { if (timer) clearInterval(timer); timer = null; say = ""; reset(); render(); } })
    ]);
    UI.keys(root, { "0": function () { step(0); }, "1": function () { step(1); }, d: function () { tdiBtn.set(!tdiBtn.get()); } });
    svg.addEventListener("click", function (e) {
      var g = e.target.closest && e.target.closest(".tp-n"); if (!g) return;
      var k = g.getAttribute("data-k");
      if (S[m.st][4] === k) step(0); else if (S[m.st][5] === k) step(1);
    });
    root.appendChild(bar);
    root.appendChild(el("div", { class: "tp-grid" }, [svg, el("div", {}, [regs])]));
    root.appendChild(wave);
    root.appendChild(el("p", { class: "simnote" }, [note]));
    reset(); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="tap"]').forEach(init); });
})();
