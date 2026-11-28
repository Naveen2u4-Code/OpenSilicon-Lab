/* F01 · FPGA fabric explorer. A simplified floorplan of four real FPGAs: columns of
   logic tiles, block RAM and DSP columns, I/O around the edge, clock resources and (on
   Zynq) a hard processor. Click a resource to see what it does and what it maps from. */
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

  var KIND = {
    L: { name: "Logic tile (CLB / PLB / slice)", cls: "fl", text: "LUTs, flip-flops and the carry chain. iCE40: a PLB of 8 logic cells, each one LUT4 + DFF + carry. Xilinx 7-series: a CLB of 2 slices, each 4 LUT6 + 8 flip-flops + CARRY4; in a SLICEM the LUTs can also be 64-bit RAMs or shift registers. Synthesis maps your combinational logic, adders and registers here." },
    B: { name: "Block RAM column", cls: "fb", text: "Dedicated dual-port SRAM blocks with registered read ports. iCE40: SB_RAM40_4K (4 kbit, 256×16 to 2048×2). Xilinx: RAMB36E1 (36 kbit, also usable as two 18 kbit). Synthesis infers them from an array with a synchronous read (D06), or you instantiate them. FIFOs, line buffers, CPU memories." },
    D: { name: "DSP column", cls: "fd", text: "Hard multiply-accumulate blocks. iCE40 UP5K: SB_MAC16 (16×16, 32-bit accumulator). Xilinx: DSP48E1 (25×18 multiply, 48-bit ALU, pre-adder, pattern detect). Inferred from a*b and a*b+c with registers around them; pipeline registers inside the block are what let it run at 400+ MHz." },
    I: { name: "I/O banks", cls: "fi", text: "Each pin has an I/O cell with input/output registers, tri-state control and DDR flip-flops. Pins are grouped in banks that share one supply voltage (VCCO), so every pin in a bank uses a compatible IO standard: LVCMOS33, LVCMOS18, LVDS, SSTL for DDR memory. Pin constraints (PCF, XDC, QSF) assign ports to pins and set the standard." },
    C: { name: "Clocking (PLL / MMCM, global buffers)", cls: "fc", text: "PLLs and MMCMs multiply, divide and phase-shift clocks. Global buffers (SB_GB, BUFG) drive a low-skew clock network that reaches every flip-flop. A clock on ordinary routing would have large skew: always bring clocks in on a clock-capable pin and through a global buffer." },
    P: { name: "Processing system (hard ARM)", cls: "fp", text: "Zynq-7000: a dual Cortex-A9 with DDR controller, caches, USB, Ethernet, UART, SPI, I2C, all hard silicon, connected to the fabric through AXI ports. The fabric is configured by the processor's boot loader. Software is written in Vitis; the hardware platform (.xsa) comes from Vivado." },
    G: { name: "Multi-gigabit transceivers", cls: "fg", text: "SerDes blocks: serialiser, CDR, equaliser and PLL for 6–12 Gb/s links (GTP on Artix-7, GTX/GTH on bigger parts). PCIe, 10G Ethernet, JESD204B ADCs and Aurora run on these. Covered in F07." }
  };

  // floorplan: rows of column patterns, plus resource numbers from the vendor data sheets
  var DEV = [
    { id: "up5k", name: "Lattice iCE40 UP5K", cols: "ILLLBLLLLDLLLLBLLLLI", rows: 12, corner: "C",
      res: [["Logic cells (LUT4 + FF)", "5,280"], ["Block RAM", "30 × 4 kbit = 120 kbit"], ["Single-port RAM (SPRAM)", "4 × 256 kbit = 1 Mbit"], ["DSP (SB_MAC16)", "8"], ["PLL", "1"], ["Global buffers", "8"], ["Hard I2C / SPI", "2 / 2"]],
      note: "Small, low power, cheap, configured from SPI flash. The open flow (Yosys + nextpnr + icestorm) supports it fully: the lab target." },
    { id: "ecp5", name: "Lattice ECP5 LFE5U-25F", cols: "ILLLLBLLLLDLLLLBLLLLDLLLLI", rows: 14, corner: "C",
      res: [["LUT4", "24,000"], ["Block RAM (EBR)", "56 × 18 kbit = 1,008 kbit"], ["Distributed RAM", "194 kbit"], ["18×18 multipliers", "28"], ["PLL / DLL", "2 / 2"]],
      note: "Mid-range Lattice part with DDR3 support and (in the -5G versions) SerDes. Fully supported by Yosys + nextpnr-ecp5 + Project Trellis; Lattice's own tool is Diamond." },
    { id: "a35t", name: "Xilinx Artix-7 XC7A35T", cols: "ILLLBLLLDLLLLCLLLLBLLLDLLLLBLLLGI", rows: 16, corner: "",
      res: [["LUT6", "20,800"], ["Flip-flops", "41,600"], ["Distributed RAM", "400 kbit"], ["Block RAM", "50 × 36 kbit = 1,800 kbit"], ["DSP48E1", "90"], ["Clock tiles (MMCM + PLL)", "5"], ["GTP transceivers", "4 (not bonded out in every package)"]],
      note: "The part on the Arty A7 and Basys 3 boards. Vendor flow: Vivado (free edition supports it). Open flow: Yosys synth_xilinx + nextpnr-xilinx / openXC7 (experimental)." },
    { id: "z7020", name: "Xilinx Zynq-7020 (SoC FPGA)", cols: "PPPPPPPPLLBLLDLLCLLBLLDLLBLLI", rows: 16, corner: "",
      res: [["LUT6", "53,200"], ["Flip-flops", "106,400"], ["Block RAM", "140 × 36 kbit = 4.9 Mbit"], ["DSP48E1", "220"], ["Clock tiles", "4"], ["Processor", "dual Cortex-A9 + DDR3 controller"]],
      note: "An ARM SoC with FPGA fabric beside it, connected by AXI. Hardware in Vivado (block design, IP integrator), software in Vitis. Boards: PYNQ-Z2, Zybo Z7." }
  ];

  function init(root) {
    var dev = DEV[0], pick = "L";
    var pic = s("svg", { viewBox: "0 0 600 300", class: "fabpic", role: "img", "aria-label": "FPGA floorplan" });
    var legend = el("div", { class: "chips" });
    var info = el("div");
    var table = el("div", { class: "table-scroll" });

    function draw() {
      while (pic.firstChild) pic.removeChild(pic.firstChild);
      var cols = dev.cols.split(""), nc = cols.length, nr = dev.rows;
      var W = 600 / nc, H = 300 / nr;
      var procW = cols.filter(function (c) { return c === "P"; }).length;
      for (var c = 0; c < nc; c++) for (var r = 0; r < nr; r++) {
        var k = cols[c];
        if (k === "P") continue;
        if ((r === 0 || r === nr - 1) && k !== "I") k = "I";                       // I/O ring top and bottom
        if (dev.corner && (c === 1 || c === nc - 2) && (r === 1 || r === nr - 2)) k = dev.corner; // PLLs in the corners
        if (k === "C" && dev.cols[c] === "C" && r % 4 !== 1) k = "Cs";            // clock spine
        var kk = k === "Cs" ? "C" : k;
        var tall = (kk === "B" || kk === "D") ? 2 : 1;
        if ((kk === "B" || kk === "D") && r % 2 === 0) continue;               // 2-row blocks start on odd rows
        var rect = s("rect", { x: c * W + 1, y: r * H + 1, width: W - 2, height: Math.max(1, Math.min(tall, nr - 1 - r)) * H - 2, rx: 2,
          class: "ftile " + KIND[kk].cls + (kk === pick ? " sel" : "") + (k === "Cs" ? " spine" : "") });
        (function (q) { rect.addEventListener("click", function () { pick = q; render(); }); })(kk);
        pic.appendChild(rect);
      }
      if (procW) {
        var pr = s("rect", { x: 1, y: H + 1, width: procW * W - 2, height: (nr - 2) * H - 2, rx: 6, class: "ftile fp" + (pick === "P" ? " sel" : "") });
        pr.addEventListener("click", function () { pick = "P"; render(); });
        pic.appendChild(pr);
        pic.appendChild(s("text", { x: procW * W / 2, y: 150, "text-anchor": "middle", class: "fablab" }, "ARM Cortex-A9 ×2"));
        pic.appendChild(s("text", { x: procW * W / 2, y: 168, "text-anchor": "middle", class: "fablab small" }, "processing system"));
      }
    }
    function render() {
      draw();
      legend.innerHTML = "";
      Object.keys(KIND).forEach(function (k) {
        var present = dev.cols.indexOf(k) >= 0 || k === "I" || (k === "C" && (dev.corner || dev.cols.indexOf("C") >= 0));
        if (!present) return;
        legend.appendChild(el("button", { type: "button", class: "chip" + (k === pick ? " on" : ""), html: "<span class='fsw " + KIND[k].cls + "'></span> " + KIND[k].name, onclick: function () { pick = k; render(); } }));
      });
      info.innerHTML = "<div class='verdict ok'><b>" + KIND[pick].name + ".</b> " + KIND[pick].text + "</div>";
      table.innerHTML = "<table><tr><th colspan='2'>" + dev.name + "</th></tr>" + dev.res.map(function (r) { return "<tr><td>" + r[0] + "</td><td><b>" + r[1] + "</b></td></tr>"; }).join("") + "</table><p class='simnote'>" + dev.note + "</p>";
    }
    var seg = UI.seg(DEV.map(function (d) { return [d.id, d.name.replace("Lattice ", "").replace("Xilinx ", "")]; }), dev.id, function (v) {
      dev = DEV.filter(function (d) { return d.id === v; })[0];
      if (pick === "P" && v !== "z7020") pick = "L";
      if (pick === "G" && dev.cols.indexOf("G") < 0) pick = "L";
      render();
    });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(pic);
    root.appendChild(legend);
    root.appendChild(info);
    root.appendChild(table);
    root.appendChild(el("p", { class: "simnote", text: "Floorplans are schematic (the real tile counts are much larger); the resource numbers are from the vendors' data sheets." }));
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="fabric"]').forEach(init);
  });
})();
