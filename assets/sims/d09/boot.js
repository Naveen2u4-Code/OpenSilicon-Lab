/* D09 · How a small RISC-V SoC boots, step by step, on its memory map.
   Each step shows the program counter, the regions the CPU touches (read, write or execute)
   and what appears on the UART console. */
(function () {
  "use strict";
  var el = UI.el;
  var MAP = [
    { id: "rom",   base: 0x00000000, size: "16 KB",  name: "Boot ROM", what: "mask ROM inside the chip; holds the reset vector and first-stage boot code" },
    { id: "clint", base: 0x02000000, size: "64 KB",  name: "CLINT", what: "RISC-V core-local timer (mtime, mtimecmp) and software interrupts" },
    { id: "plic",  base: 0x0C000000, size: "64 MB",  name: "PLIC", what: "platform interrupt controller: priorities, enables, claim/complete for peripheral IRQs" },
    { id: "sram",  base: 0x10000000, size: "64 KB",  name: "On-chip SRAM", what: "works from reset: stack and data for the boot code" },
    { id: "flash", base: 0x20000000, size: "16 MB",  name: "SPI flash (XIP window)", what: "external flash, readable as memory through the SPI controller" },
    { id: "uart",  base: 0x40000000, size: "4 KB",   name: "UART", what: "APB peripheral: console" },
    { id: "spi",   base: 0x40001000, size: "4 KB",   name: "SPI controller", what: "APB peripheral: flash commands" },
    { id: "gpio",  base: 0x40002000, size: "4 KB",   name: "GPIO / timer", what: "APB peripheral: boot-mode pins, LEDs" },
    { id: "ddrc",  base: 0x40010000, size: "64 KB",  name: "DDR controller registers", what: "timing, mode registers, PHY training control" },
    { id: "ddr",   base: 0x80000000, size: "256 MB", name: "DDR SDRAM", what: "main memory; unusable until the controller is initialised" }
  ];
  var STEPS = [
    { pc: null, t: "Power on, reset held", d: "Clocks start and the reset synchroniser holds every flop. Nothing executes. DDR contents are random and its controller is off.", use: {} },
    { pc: 0x00000000, t: "Reset released: fetch from the reset vector", d: "The CPU's PC is hard-wired to the reset vector, 0x0000_0000 here, which the address decoder maps to the boot ROM. The first instructions are fetched from ROM.", use: { rom: "x" } },
    { pc: 0x00000010, t: "Set up a stack in SRAM, clear .bss", d: "C code needs a stack. The only RAM that works without set-up is the on-chip SRAM, so sp = 0x1001_0000 (its top). The ROM's start-up code also zeroes .bss and copies .data.", use: { rom: "x", sram: "w" } },
    { pc: 0x00000120, t: "Bring up the console", d: "Write the UART baud register and print a banner, so a person (or a test) can see that the chip is alive. Everything after this can report errors.", use: { rom: "x", sram: "rw", uart: "w" }, out: "BootROM v1.0\n" },
    { pc: 0x00000180, t: "Read the boot-mode pins", d: "Strap pins (or eFuses) select where to boot from: SPI flash, an SD card, or a UART/USB download for a blank board.", use: { rom: "x", gpio: "r" }, out: "boot mode: SPI flash\n" },
    { pc: 0x00000220, t: "Read the image header from flash", d: "Send READ (0x03) or fast-read commands to the flash through the SPI controller and read the header: magic number, image length, load address, entry point, checksum or signature.", use: { rom: "x", spi: "rw", flash: "r", sram: "w" }, out: "image 0x0003_8000 bytes -> 0x8000_0000\n" },
    { pc: 0x00000400, t: "Initialise the DDR controller", d: "Program the controller's timing registers (tRCD, CL, tRP, refresh), send the DRAM mode-register commands, then run PHY training (write levelling, read DQS gating, eye centring). Only after this is DDR usable.", use: { rom: "x", ddrc: "w", ddr: "rw" }, out: "DDR: 256 MB, training OK\n" },
    { pc: 0x00000600, t: "Copy the image into DDR", d: "Copy the second-stage image (an application, or a bootloader such as U-Boot) from flash to its load address in DDR, often with DMA.", use: { rom: "x", spi: "rw", flash: "r", ddr: "w" }, out: "loading.......... done\n" },
    { pc: 0x00000700, t: "Check the image", d: "Verify a CRC, or a cryptographic signature against a key fused into the chip (secure boot). A bad image is rejected and the ROM falls back to UART download.", use: { rom: "x", ddr: "r" }, out: "CRC OK\n" },
    { pc: 0x80000000, t: "Jump to the entry point", d: "Set PC to the entry point. The boot ROM's job is done; the next stage runs from DDR, sets up the PLIC and CLINT for interrupts, and starts the operating system or main().", use: { ddr: "x", plic: "w", clint: "w", uart: "w" }, out: "Hello from DDR\n" }
  ];
  function hex(v) { return "0x" + (v >>> 0).toString(16).toUpperCase().padStart(8, "0").replace(/(....)(....)/, "$1_$2"); }

  function init(root) {
    var i = 0;
    var bar = el("div", { class: "simbar" });
    var prev = el("button", { type: "button", class: "btn small", text: "◀ back", onclick: function () { if (i > 0) { i--; render(); } } });
    var next = el("button", { type: "button", class: "btn small", text: "next step ▶", onclick: function () { if (i < STEPS.length - 1) { i++; render(); } } });
    var reset = el("button", { type: "button", class: "btn small", text: "reset", onclick: function () { i = 0; render(); } });
    bar.appendChild(prev); bar.appendChild(next); bar.appendChild(reset);
    var head = el("div", { class: "readout" }), desc = el("p", { class: "simnote" }), tbl = el("div", { class: "ttwrap" });
    var con = el("pre", { class: "mini", style: "min-height:6.5em;margin-top:.5rem" });
    root.appendChild(bar); root.appendChild(head); root.appendChild(desc); root.appendChild(tbl); root.appendChild(con);
    UI.keys(root, { n: function () { next.click(); }, b: function () { prev.click(); } });

    function render() {
      var s = STEPS[i];
      head.innerHTML = "<span>step <b>" + i + "</b> / " + (STEPS.length - 1) + "</span><span><b>" + s.t + "</b></span><span>PC = <b>" + (s.pc === null ? "-" : hex(s.pc)) + "</b></span>";
      desc.textContent = s.d;
      var h = "<table class='tt'><tr><th>base</th><th>size</th><th>region</th><th>this step</th><th style='text-align:left'>what it is</th></tr>";
      MAP.forEach(function (m) {
        var u = s.use[m.id] || "", cls = u ? (u.indexOf("x") >= 0 ? "cur" : "one") : "";
        var word = { x: "execute", r: "read", w: "write", rw: "read/write" }[u] || "";
        h += "<tr class='" + cls + "'><td>" + hex(m.base) + "</td><td>" + m.size + "</td><td>" + m.name + "</td><td>" + word + "</td><td style='text-align:left'>" + m.what + "</td></tr>";
      });
      tbl.innerHTML = h + "</table>";
      var out = ""; for (var k = 0; k <= i; k++) if (STEPS[k].out) out += STEPS[k].out;
      con.textContent = "UART console\n------------\n" + out;
      prev.disabled = i === 0; next.disabled = i === STEPS.length - 1;
    }
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="boot"]').forEach(init); });
})();
