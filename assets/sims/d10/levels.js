/* D10 · IP, subsystem and SoC-level verification: what is the DUT, what is modelled, where the
   stimulus comes from, what is checked, and how fast it runs. */
(function () {
  "use strict";
  var el = UI.el;
  // role: dut (real RTL under test), vip (verification IP / bus agent), tb (testbench component),
  // sw (software running on the DUT's own CPU), stub (simplified model of a neighbour)
  var LV = {
    ip: {
      name: "IP (block) level", dut: "sync_fifo",
      blocks: [
        ["tb", "generator", "directed and random push/pop requests"],
        ["tb", "driver", "drives push, pop, wdata on every port"],
        ["dut", "sync_fifo", "the only RTL in the simulation"],
        ["tb", "monitor", "records full, empty, count, rdata"],
        ["tb", "scoreboard + model", "compares every cycle with the reference model"]
      ],
      stim: "The testbench drives every port of the block directly, so any input sequence is possible, including ones the rest of the chip would never produce.",
      check: "A scoreboard with a reference model, assertions on the ports, functional and code coverage. The goal is every feature of the block's specification and every corner case.",
      bugs: "Bugs inside the block: off-by-one flags, wrong behaviour on simultaneous events, pointer wrap-around, reset values. This is where most bugs should be found: cheap to debug, fast to simulate.",
      speed: 1.9e6, speedNote: "measured: the D10 lab testbench, 1.9 M cycles/s in Verilator, 27 k cycles/s in Icarus",
      who: "IP / block verification engineer"
    },
    sub: {
      name: "Subsystem level", dut: "UART subsystem",
      blocks: [
        ["vip", "APB agent (VIP)", "plays the CPU: register reads and writes"],
        ["dut", "APB slave + registers", ""],
        ["dut", "TX / RX FIFOs", "the IP verified at block level"],
        ["dut", "UART core", ""],
        ["dut", "interrupt logic", ""],
        ["vip", "UART agent (VIP)", "plays the far end of the serial line"],
        ["tb", "scoreboard", "APB write → serial byte; serial byte → APB read"]
      ],
      stim: "Bus agents (verification IP) drive the subsystem's external interfaces: an APB master instead of the CPU, a UART model on the serial pins. Internal ports between the IPs are no longer reachable.",
      check: "End-to-end: data written over APB must come out on the serial line, and the reverse. Register map, reset values, interrupts and FIFO thresholds between blocks. Block-level checkers can be reused as passive monitors inside.",
      bugs: "Integration bugs: wrong connections, swapped bits, register addresses, clock and reset wiring, an interrupt that is never cleared, two blocks that read the specification differently.",
      speed: 2e5, speedNote: "typical order of magnitude for a subsystem of a few IPs in an event-driven simulator",
      who: "subsystem / integration verification engineer"
    },
    soc: {
      name: "SoC level", dut: "the whole chip",
      blocks: [
        ["sw", "C test program", "runs on the chip's own CPU"],
        ["dut", "RISC-V CPU", ""],
        ["dut", "interconnect (AXI/APB)", ""],
        ["dut", "boot ROM, SRAM, DDR ctrl", ""],
        ["dut", "UART, SPI, GPIO, timers", ""],
        ["vip", "pin-level models", "SPI flash, DDR memory model, UART terminal, JTAG"],
        ["tb", "test monitor", "pass/fail from software via a mailbox, GPIO or UART"]
      ],
      stim: "Mostly software: C or assembly tests compiled for the chip's CPU, loaded into memory or the flash model, plus pin-level models of the board. The CPU's view decides which sequences are possible.",
      check: "Use cases and flows rather than features: boot, memory map, every peripheral reachable from software, interrupts end to end, DMA, low-power modes, clock and reset sequencing. Tests report their own result.",
      bugs: "System bugs: boot sequence, address decoding, clock and reset ordering, power domains, performance under real traffic, hardware/software interface mistakes.",
      speed: 300, speedNote: "typical for a large SoC in RTL simulation (10 to 1000 cycles/s); emulators reach about 1 M cycles/s and FPGA prototypes 10 to 50 M cycles/s",
      who: "SoC verification engineer, with software engineers"
    }
  };
  var COL = { dut: "var(--digital)", vip: "var(--fpga)", tb: "var(--warn)", sw: "var(--edc)" };
  var LAB = { dut: "DUT (RTL under test)", vip: "verification IP / bus agent", tb: "testbench component", sw: "software on the DUT" };

  function fmtT(s) {
    if (s < 1) return (s * 1000).toFixed(0) + " ms";
    if (s < 120) return s.toFixed(s < 10 ? 1 : 0) + " s";
    if (s < 7200) return (s / 60).toFixed(0) + " min";
    if (s < 172800) return (s / 3600).toFixed(1) + " h";
    if (s < 3e7) return (s / 86400).toFixed(0) + " days";
    return (s / 3.15e7).toFixed(0) + " years";
  }

  function init(root) {
    var cur = "ip", cyc = 6;
    var bar = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([["ip", "IP level"], ["sub", "subsystem level"], ["soc", "SoC level"]], cur, function (v) { cur = v; render(); }));
    var diagram = el("div", { style: "display:flex;flex-wrap:wrap;gap:.5rem;align-items:stretch;margin:.4rem 0" });
    var legend = el("div", { class: "readout" });
    var tbl = el("div", { class: "ttwrap" });
    var sl = UI.slider("a test that needs", 3, 9, 0.5, cyc, function (v) { return "10^" + v + " = " + Math.round(Math.pow(10, v)).toLocaleString("en") + " cycles"; }, function (v) { cyc = v; render(); });
    var times = el("div", { class: "readout" });
    root.appendChild(bar); root.appendChild(diagram); root.appendChild(legend); root.appendChild(tbl);
    root.appendChild(el("div", { class: "simbar", style: "margin-top:.6rem" }, [sl])); root.appendChild(times);

    function render() {
      var L = LV[cur];
      diagram.innerHTML = "";
      L.blocks.forEach(function (b, i) {
        var box = el("div", { style: "flex:1 1 120px;min-width:110px;border:2px solid " + COL[b[0]] + ";border-radius:10px;padding:.45rem .55rem;background:" +
          (b[0] === "dut" ? "color-mix(in srgb, var(--digital) 12%, transparent)" : "var(--panel)") + ";font-size:.82rem" },
          [el("b", { text: b[1], style: "display:block;color:" + COL[b[0]] }), el("span", { text: b[2], style: "color:var(--ink-2)" })]);
        diagram.appendChild(box);
        if (i < L.blocks.length - 1) diagram.appendChild(el("span", { text: "⇄", style: "align-self:center;color:var(--ink-3)" }));
      });
      legend.innerHTML = Object.keys(LAB).map(function (k) {
        return "<span><i style='display:inline-block;width:10px;height:10px;border-radius:3px;background:" + COL[k] + "'></i> " + LAB[k] + "</span>";
      }).join("");
      tbl.innerHTML = "<table class='tt' style='text-align:left'>" +
        "<tr><th style='text-align:left'>DUT</th><td style='text-align:left'>" + L.dut + "</td></tr>" +
        "<tr><th style='text-align:left'>stimulus</th><td style='text-align:left;white-space:normal'>" + L.stim + "</td></tr>" +
        "<tr><th style='text-align:left'>checking</th><td style='text-align:left;white-space:normal'>" + L.check + "</td></tr>" +
        "<tr><th style='text-align:left'>bugs found here</th><td style='text-align:left;white-space:normal'>" + L.bugs + "</td></tr>" +
        "<tr><th style='text-align:left'>speed</th><td style='text-align:left;white-space:normal'>~" + L.speed.toLocaleString("en") + " cycles/s: " + L.speedNote + "</td></tr>" +
        "<tr><th style='text-align:left'>done by</th><td style='text-align:left'>" + L.who + "</td></tr></table>";
      var n = Math.pow(10, cyc);
      times.innerHTML = ["ip", "sub", "soc"].map(function (k) {
        var t = n / LV[k].speed;
        return "<span" + (k === cur ? " style='outline:2px solid var(--digital)'" : "") + ">" + LV[k].name + ": <b>" + fmtT(t) + "</b></span>";
      }).join("") + "<span>booting Linux takes about 10^9 to 10^10 cycles: only emulation or FPGA prototypes get there</span>";
    }
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="levels"]').forEach(init); });
})();
