/* D08 · Address decoding in a small SoC. The AHB decoder turns HADDR into one HSEL per
   slave from the upper address bits; the APB bridge decodes again into one PSEL per
   peripheral. An address that matches nothing goes to the default slave, which answers
   with an error (AHB ERROR, AXI DECERR). */
(function () {
  "use strict";
  var el = UI.el;
  var MAP = [
    { name: "Boot ROM", base: 0x00000000, size: 0x10000, bus: "AHB", sel: "HSEL_ROM", bits: "HADDR[31:16] == 16'h0000" },
    { name: "SRAM", base: 0x20000000, size: 0x10000, bus: "AHB", sel: "HSEL_SRAM", bits: "HADDR[31:16] == 16'h2000" },
    { name: "APB bridge", base: 0x40000000, size: 0x10000, bus: "AHB", sel: "HSEL_APB", bits: "HADDR[31:16] == 16'h4000", sub: [
      { name: "UART", off: 0x0000, sel: "PSEL_UART" },
      { name: "SPI", off: 0x1000, sel: "PSEL_SPI" },
      { name: "GPIO", off: 0x2000, sel: "PSEL_GPIO" },
      { name: "Timer", off: 0x3000, sel: "PSEL_TIMER" }
    ] }
  ];
  function hex(v) { return "0x" + (v >>> 0).toString(16).toUpperCase().padStart(8, "0"); }

  function decode(a) {
    for (var i = 0; i < MAP.length; i++) {
      var m = MAP[i];
      if (a >= m.base && a < m.base + m.size) {
        var off = a - m.base, r = { m: m, off: off };
        if (m.sub) {
          var p = off >>> 12;
          r.p = p < m.sub.length ? m.sub[p] : null;
          r.poff = off & 0xFFF;
        }
        return r;
      }
    }
    return null;
  }

  function init(root) {
    var addr = 0x40002010;
    var inp = el("input", { type: "text", value: hex(addr), size: 12, "aria-label": "address" });
    inp.addEventListener("input", function () { var v = parseInt(inp.value, 16); if (!isNaN(v)) { addr = v >>> 0; render(); } });
    var quick = el("div", { class: "simbar" }, [el("label", { class: "incheck" }, ["HADDR ", inp])]);
    [["ROM", 0x00000100], ["SRAM", 0x2000FFFC], ["GPIO", 0x40002010], ["Timer", 0x40003004], ["hole in APB", 0x40008000], ["unmapped", 0x30000000]].forEach(function (q) {
      quick.appendChild(el("button", { type: "button", class: "btn", text: q[0], onclick: function () { addr = q[1]; inp.value = hex(addr); render(); } }));
    });
    var tbl = el("div", { class: "table-scroll" });
    var info = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });
    root.appendChild(quick); root.appendChild(info); root.appendChild(tbl); root.appendChild(note);

    function render() {
      var d = decode(addr);
      var h = "<table class='tt'><tr><th>slave</th><th>range</th><th>select</th><th>decode</th></tr>";
      MAP.forEach(function (m) {
        var on = d && d.m === m;
        h += "<tr" + (on && !(m.sub && !d.p) ? " class='cur'" : "") + "><td><b>" + m.name + "</b></td><td>" + hex(m.base) + "–" + hex(m.base + m.size - 1) + "</td><td>" + m.sel + (on ? " = 1" : "") + "</td><td><code>" + m.bits + "</code></td></tr>";
        (m.sub || []).forEach(function (p) {
          var pon = on && d.p === p;
          h += "<tr" + (pon ? " class='cur'" : "") + "><td>&nbsp;&nbsp;↳ " + p.name + "</td><td>" + hex(m.base + p.off) + "–" + hex(m.base + p.off + 0xFFF) + "</td><td>" + p.sel + (pon ? " = 1" : "") + "</td><td><code>PADDR[15:12] == 4'h" + (p.off >> 12) + "</code></td></tr>";
        });
      });
      h += "<tr" + (!d ? " class='diff'" : "") + "><td><b>default slave</b></td><td>everything else</td><td>HSEL_DEF" + (!d ? " = 1" : "") + "</td><td>none of the above</td></tr>";
      tbl.innerHTML = h + "</table>";
      if (!d) {
        info.innerHTML = "<span>" + hex(addr) + " → <b style='color:#d64545'>no slave</b>: the default slave answers ERROR (AXI: DECERR)</span>";
        note.textContent = "Every address must select exactly one slave. The default slave covers all the gaps, so a stray pointer gets an error response instead of hanging the bus.";
      } else if (d.m.sub && !d.p) {
        info.innerHTML = "<span>" + hex(addr) + " → <b>" + d.m.name + "</b>, offset " + hex(d.off) + "</span><span><b style='color:#d64545'>no peripheral there</b>: the bridge answers PSLVERR → AHB ERROR</span>";
        note.textContent = "The AHB decoder only looks at the top 16 bits, so the whole 64 KiB window goes to the bridge. Inside it only four 4 KiB slots are used; the bridge must answer the rest itself, as the lab's ahb2apb does.";
      } else {
        info.innerHTML = "<span>" + hex(addr) + " → <b>" + d.m.name + (d.p ? " / " + d.p.name : "") + "</b></span><span>offset in slave: <b>" + hex(d.p ? d.poff : d.off) + "</b></span>" + (d.p ? "<span>register " + ((d.poff >> 2)) + " (word offset)</span>" : "");
        note.textContent = "Decoding compares only the upper address bits, so it is a few comparators: cheap and fast. Making every region a power of two in size and aligned to its size is what makes this possible. The slave itself only sees the low bits (the offset).";
      }
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="addrmap"]').forEach(init);
  });
})();
