/* D09 · UART / SPI / I2C waveform generator. Pick a protocol and the bytes to send; the
   waveforms are built bit by bit with the protocol's rules (frame, mode, start/stop, ACK),
   and the readout lists each field. */
(function () {
  "use strict";
  var el = UI.el;
  function hex2(v) { return v.toString(16).toUpperCase().padStart(2, "0"); }
  function parseByte(s, dflt) {
    s = String(s).trim();
    if (/^'.'$/.test(s) || /^.$/.test(s) && !/[0-9a-f]/i.test(s)) return s.replace(/'/g, "").charCodeAt(0) & 255;
    var v = parseInt(s.replace(/^0x/i, ""), 16);
    return isNaN(v) ? dflt : v & 255;
  }

  /* ---------------- UART: one sample per bit ---------------- */
  function uart(o) {
    var line = [1, 1], lab = ["idle", "idle"], b = o.byte;
    line.push(0); lab.push("start");
    for (var i = 0; i < 8; i++) { line.push((b >> i) & 1); lab.push("D" + i); }
    var ones = 0; for (i = 0; i < 8; i++) ones += (b >> i) & 1;
    if (o.parity !== "none") { var p = o.parity === "even" ? ones & 1 : 1 - (ones & 1); line.push(p); lab.push("P"); }
    for (i = 0; i < o.stop; i++) { line.push(1); lab.push("stop"); }
    line.push(1, 1); lab.push("idle", "idle");
    var nb = line.length - 4;
    return {
      sig: [{ name: "TX", values: line }, { name: "field", values: lab, bus: true }],
      edges: line.map(function (_, k) { return k; }),
      info: "<span>byte <b>0x" + hex2(b) + "</b> = " + b.toString(2).padStart(8, "0") + "b, sent LSB first</span>" +
        "<span>frame <b>" + nb + " bits</b> (" + (o.parity === "none" ? "8N" : "8" + o.parity[0].toUpperCase()) + o.stop + ")</span>" +
        "<span>at " + o.baud + " baud: <b>" + (nb * 1e6 / o.baud).toFixed(1) + " µs</b>, " + Math.floor(o.baud / nb) + " bytes/s</span>" +
        (o.parity !== "none" ? "<span>ones in data: " + ones + " → parity bit " + line[11] + "</span>" : "")
    };
  }

  /* ---------------- SPI: 2 samples per SCK half-period ---------------- */
  function spi(o) {
    var cpol = o.mode >> 1, cpha = o.mode & 1, R = 2;
    var cs = [], sck = [], mosi = [], miso = [], smp = [], bit = [];
    function push(c, k, mo, mi, s, l) { for (var r = 0; r < R; r++) { cs.push(c); sck.push(k); mosi.push(mo); miso.push(mi); smp.push(r === 0 ? s : 0); bit.push(l); } }
    var idle = "x";
    push(1, cpol, idle, "z", 0, ""); push(1, cpol, idle, "z", 0, "");
    // CS falls; with CPHA 0 the first bit is already on the lines
    var mo = cpha ? idle : (o.mosi >> 7) & 1, mi = cpha ? idle : (o.miso >> 7) & 1, cur = cpha ? -1 : 7;
    push(0, cpol, mo, mi, 0, cur >= 0 ? "b" + cur : "");
    for (var e = 0; e < 16; e++) {
      var lead = e % 2 === 0, bi = 7 - (e >> 1), sample = lead !== !!cpha;
      if (!sample) {               // shift edge: present the next bit
        var nb = cpha ? bi : bi - 1;
        if (nb >= 0) { mo = (o.mosi >> nb) & 1; mi = (o.miso >> nb) & 1; cur = nb; }
      }
      push(0, lead ? 1 - cpol : cpol, mo, mi, sample ? 1 : 0, cur >= 0 ? "b" + cur : "");
    }
    push(0, cpol, mo, mi, 0, ""); push(1, cpol, idle, "z", 0, ""); push(1, cpol, idle, "z", 0, "");
    var fix = function (a) { return a.map(function (v) { return v === "z" ? "x" : v; }); };
    return {
      sig: [{ name: "CS_n", values: cs }, { name: "SCK", values: sck }, { name: "MOSI", values: fix(mosi) },
            { name: "MISO", values: fix(miso) }, { name: "sample", values: smp }, { name: "bit", values: bit, bus: true }],
      edges: null,
      info: "<span>mode <b>" + o.mode + "</b>: CPOL=" + cpol + " (SCK idles " + (cpol ? "high" : "low") + "), CPHA=" + cpha +
        " (sample on the " + (cpha ? "second" : "first") + " edge: " + (((cpol ^ cpha) === 0) ? "rising" : "falling") + ")</span>" +
        "<span>master sends <b>0x" + hex2(o.mosi) + "</b>, slave returns <b>0x" + hex2(o.miso) + "</b> in the same 8 clocks</span>"
    };
  }

  /* ---------------- I2C: 4 samples per bit (SCL low, low, high, high) ---------------- */
  function i2c(o) {
    var scl = [], sda = [], sda1 = [], sda2 = [], lab = [], lost = -1;
    var addr2 = o.arb ? (o.addr ^ 0x08) : null;           // a second master that differs in A3
    function q(c, d, d2, l, d1) { scl.push(c); sda.push(d); sda1.push(d1 === undefined ? d : d1); sda2.push(d2); lab.push(l); }
    function bitOut(v, v2, l, stretch, v1) {
      q(0, v, v2, l, v1); q(0, v, v2, l, v1);
      for (var s = 0; s < (stretch || 0); s++) q(0, v, v2, "stretch", v1);
      q(1, v, v2, l, v1); q(1, v, v2, l, v1);
    }
    q(1, 1, 1, "idle"); q(1, 1, 1, "idle");
    q(1, 0, 0, "START"); q(1, 0, 0, "START");                 // SDA falls while SCL high
    var a = (o.addr << 1) | o.rw, a2 = addr2 !== null ? ((addr2 << 1) | o.rw) : null, alive2 = a2 !== null;
    for (var i = 7; i >= 0; i--) {
      var b1 = (a >> i) & 1, b2 = alive2 ? (a2 >> i) & 1 : 1, wire = b1 & b2;
      if (alive2 && b1 === 1 && b2 === 0 && lost < 0) lost = 7 - i;          // master 1 lost (sees 0 while sending 1)
      if (alive2 && b2 === 1 && b1 === 0) alive2 = false;                     // master 2 lost: releases SDA
      bitOut(wire, b2, i === 0 ? "R/W" : "A" + (i - 1), 0, b1);
      if (lost >= 0) break;
    }
    var won = lost >= 0 ? "master 2" : "master 1";
    if (lost < 0) {
      bitOut(o.ack ? 0 : 1, 1, o.ack ? "ACK" : "NACK", 0);
      if (o.ack) {
        for (i = 7; i >= 0; i--) bitOut((o.data >> i) & 1, 1, "D" + i, (o.stretch && i === 7) ? 6 : 0);
        bitOut(o.rw ? 1 : 0, 1, o.rw ? "NACK" : "ACK");
      }
      q(0, 0, 1, "STOP"); q(1, 0, 1, "STOP"); q(1, 1, 1, "STOP"); q(1, 1, 1, "idle");   // SDA rises while SCL high
    } else { q(0, 1, 1, "..."); q(1, 1, 1, "..."); }
    var sig = [{ name: "SCL", values: scl }, { name: "SDA (wire)", values: sda }];
    if (o.arb) { sig.push({ name: "M1 drives", values: sda1 }); sig.push({ name: "M2 drives", values: sda2 }); }
    sig.push({ name: "field", values: lab, bus: true });
    var info = "<span>address <b>0x" + hex2(o.addr) + "</b> + " + (o.rw ? "R" : "W") + " → first byte 0x" + hex2(a) + "</span>";
    if (o.arb) info += "<span>arbitration: M1 sends 0x" + hex2(a) + ", M2 sends 0x" + hex2(a2) + "; " +
      (lost >= 0 ? "<b>M1 sends a 1 but reads a 0 at address bit A" + (6 - lost) + " and backs off</b>; M2 carries on unharmed" : "<b>M2 backs off</b>") + "</span>";
    else info += "<span>" + (o.ack ? "slave ACKs (pulls SDA low in the 9th clock)" : "no slave at this address: NACK, the master sends STOP") + "</span>";
    if (o.stretch && o.ack && !o.arb) info += "<span>clock stretching: the slave holds SCL low before D7 until it is ready</span>";
    return { sig: sig, edges: null, info: info };
  }

  function init(root) {
    var st = { proto: "uart", byte: 0x41, parity: "none", stop: 1, baud: 115200, mode: 0, mosi: 0x9F, miso: 0xEF,
      addr: 0x48, rw: 0, data: 0x5A, ack: true, stretch: false, arb: false };
    var bar = el("div", { class: "simbar" }), opts = el("div", { class: "simbar" });
    var canvas = el("canvas", { class: "wavecanvas" }), info = el("div", { class: "readout" });
    bar.appendChild(UI.seg([["uart", "UART"], ["spi", "SPI"], ["i2c", "I2C"]], st.proto, function (v) { st.proto = v; build(); render(); }));
    root.appendChild(bar); root.appendChild(opts); root.appendChild(canvas); root.appendChild(info);
    function txt(label, val, set) {
      var i = el("input", { type: "text", value: val, size: 6, "aria-label": label });
      i.addEventListener("input", function () { set(i.value); render(); });
      return el("label", { class: "incheck" }, [label + " ", i]);
    }
    function sel(label, items, val, set) {
      var s = el("select", { "aria-label": label, onchange: function (e) { set(e.target.value); render(); } });
      items.forEach(function (it) { s.appendChild(el("option", { value: it[0], text: it[1], selected: String(it[0]) === String(val) })); });
      return el("label", { class: "incheck" }, [label + " ", s]);
    }
    function chk(label, val, set) {
      var c = el("input", { type: "checkbox" }); c.checked = val;
      c.addEventListener("change", function () { set(c.checked); render(); });
      return el("label", { class: "incheck" }, [c, " " + label]);
    }
    function build() {
      opts.innerHTML = "";
      if (st.proto === "uart") {
        opts.appendChild(txt("byte (hex or a character)", "41", function (v) { st.byte = parseByte(v, st.byte); }));
        opts.appendChild(sel("parity", [["none", "none"], ["even", "even"], ["odd", "odd"]], st.parity, function (v) { st.parity = v; }));
        opts.appendChild(sel("stop bits", [[1, "1"], [2, "2"]], st.stop, function (v) { st.stop = +v; }));
        opts.appendChild(sel("baud", [[9600, "9600"], [115200, "115200"], [921600, "921600"]], st.baud, function (v) { st.baud = +v; }));
      } else if (st.proto === "spi") {
        opts.appendChild(sel("mode", [[0, "0 (CPOL 0, CPHA 0)"], [1, "1 (0, 1)"], [2, "2 (1, 0)"], [3, "3 (1, 1)"]], st.mode, function (v) { st.mode = +v; }));
        opts.appendChild(txt("MOSI byte", "9F", function (v) { st.mosi = parseByte(v, st.mosi); }));
        opts.appendChild(txt("MISO byte", "EF", function (v) { st.miso = parseByte(v, st.miso); }));
      } else {
        opts.appendChild(txt("7-bit address (hex)", "48", function (v) { st.addr = parseByte(v, st.addr) & 0x7F; }));
        opts.appendChild(sel("direction", [[0, "write"], [1, "read"]], st.rw, function (v) { st.rw = +v; }));
        opts.appendChild(txt("data", "5A", function (v) { st.data = parseByte(v, st.data); }));
        opts.appendChild(chk("slave ACKs", st.ack, function (v) { st.ack = v; }));
        opts.appendChild(chk("clock stretching", st.stretch, function (v) { st.stretch = v; }));
        opts.appendChild(chk("second master (arbitration)", st.arb, function (v) { st.arb = v; }));
      }
    }
    function render() {
      var r = st.proto === "uart" ? uart(st) : st.proto === "spi" ? spi(st) : i2c(st);
      Wave.draw(canvas, r.sig, { edges: r.edges || undefined, rowH: 30, labelW: 86 });
      info.innerHTML = r.info;
    }
    build(); render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="serial"]').forEach(init); });
})();
