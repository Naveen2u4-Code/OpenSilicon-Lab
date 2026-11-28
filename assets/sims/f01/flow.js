/* F01 · The FPGA flow, tool by tool. Step through RTL -> bitstream -> board and see,
   for each step, what happens and which command, file and report it is in the open
   flow (the lab), AMD Vivado/Vitis, Intel Quartus and Lattice Radiant/Diamond. */
(function () {
  "use strict";
  var el = UI.el;

  var TOOLS = [["open", "Open source (lab)"], ["xil", "AMD Xilinx Vivado"], ["intel", "Intel Quartus Prime"], ["lat", "Lattice Radiant / Diamond"]];
  var STEPS = [
    { name: "RTL + constraints", what: "Verilog, SystemVerilog or VHDL describes the logic. Constraints tell the tools which pin each port goes to, its I/O standard, and the clock periods. Without a clock constraint, no timing analysis is meaningful.",
      open: ["rtl/*.sv, constraints/icebreaker.pcf", "set_io tx 9", "PCF (pins); clock via --freq"],
      xil: ["*.sv / *.vhd, *.xdc", "set_property PACKAGE_PIN D10 [get_ports tx]\ncreate_clock -period 10 [get_ports clk]", "XDC = Tcl commands, SDC-based"],
      intel: ["*.sv / *.vhd, *.qsf, *.sdc", "set_location_assignment PIN_AB12 -to tx\ncreate_clock -period 10 [get_ports clk]", "QSF (pins), SDC (timing)"],
      lat: ["*.v / *.vhd, *.pdc + *.sdc (Radiant), *.lpf (Diamond)", "ldc_set_location -site {9} [get_ports tx]", "PDC / LPF (pins), SDC (timing)"] },
    { name: "Simulation", what: "Run testbenches on the RTL before you build anything. A bug found here costs seconds; on the board it costs hours of probing.",
      open: ["Icarus, Verilator, GHDL, cocotb", "make sim", "PASS/FAIL log, VCD for GTKWave"],
      xil: ["Vivado simulator (xsim)", "launch_simulation  /  xvlog; xelab; xsim", "WDB waveform"],
      intel: ["Questa-Intel FPGA Edition", "vsim -do run.do", "WLF waveform"],
      lat: ["QuestaSim Lattice Edition", "vsim", "WLF waveform"] },
    { name: "Synthesis", what: "RTL becomes a netlist of the FPGA's primitives: LUTs, flip-flops, carry cells, block RAMs, DSPs. Look at the utilisation report and the warnings: inferred latches, multi-driven nets and removed logic show up here.",
      open: ["Yosys", "synth_ice40 -top top -json top.json", "stat: SB_LUT4, SB_CARRY, SB_DFF*, SB_RAM40_4K"],
      xil: ["Vivado synthesis", "synth_design -top top -part xc7a35ticsg324-1L", "report_utilization: LUT, FF, BRAM, DSP"],
      intel: ["Quartus Analysis & Synthesis", "quartus_syn proj", "ALMs, registers, M10K, DSP"],
      lat: ["Synplify Pro or LSE", "prj_run Synthesis", "LUT4, registers, EBR, DSP"] },
    { name: "Place", what: "Each primitive gets a location on the die. The placer keeps connected cells close, and puts timing-critical paths closest. Cells that must sit at fixed sites (I/O, PLL, global buffers) are placed first.",
      open: ["nextpnr-ice40", "nextpnr-ice40 --up5k --package sg48 --pcf ... --freq 12", "Device utilisation, post-place Fmax estimate"],
      xil: ["Vivado implementation", "opt_design; place_design; phys_opt_design", "post-place timing estimate"],
      intel: ["Quartus Fitter", "quartus_fit proj", "Fitter report"],
      lat: ["map + par", "prj_run Map; prj_run PAR", "MAP / PAR report"] },
    { name: "Route", what: "The router connects the placed cells through the programmable interconnect. On an FPGA, routing is often more than half of a path's delay (13.0 of 20.3 ns in the lab).",
      open: ["nextpnr-ice40 (same run)", "--asc top.asc --report report.json", "critical path, logic vs routing ns"],
      xil: ["Vivado implementation", "route_design", "report_route_status"],
      intel: ["Quartus Fitter (same run)", "quartus_fit proj", "Fitter report"],
      lat: ["par (same run)", "prj_run PAR", "PAR report"] },
    { name: "Static timing", what: "Every register-to-register path is checked against the clock period. Slack = required time − arrival time. Negative slack (WNS < 0) means the design will not work at that clock. Fix the RTL (pipeline, fewer logic levels) or the constraints, not the seed.",
      open: ["nextpnr report, icetime", "make report; make timing", "Max frequency 49.19 MHz (PASS at 12.00 MHz)"],
      xil: ["Vivado STA", "report_timing_summary -max_paths 10", "WNS, TNS, WHS, failing endpoints"],
      intel: ["Timing Analyzer", "quartus_sta proj", "Fmax summary, setup/hold slack per clock"],
      lat: ["Timing Analyzer (Radiant), TRACE (Diamond)", "runs after PAR; trce in Diamond", "Fmax, setup/hold slack"] },
    { name: "Bitstream", what: "The configuration of every LUT, flip-flop mode, routing switch and I/O cell is packed into a bitstream: the file that programs the FPGA's configuration SRAM.",
      open: ["icepack", "icepack top.asc top.bin", "top.bin (104,090 bytes for the UP5K)"],
      xil: ["Vivado", "write_bitstream top.bit", ".bit (JTAG), .bin/.mcs (flash)"],
      intel: ["Assembler", "quartus_asm proj", ".sof (JTAG), .pof/.jic (flash)"],
      lat: ["bitgen", "prj_run Export -task Bitgen", ".bit / .jed (CPLD)"] },
    { name: "Program + debug", what: "Load the bitstream over JTAG (lost at power-off) or write it to the configuration flash. Then debug on the board: clocks and resets first, then an embedded logic analyzer that records internal signals at speed (F04).",
      open: ["iceprog, openFPGALoader; LiteScope", "openFPGALoader -b icebreaker top.bin", "UART at 115200 baud: \"Hello FPGA 0000\""],
      xil: ["Hardware Manager; ILA / VIO", "open_hw_manager; program_hw_devices", "ILA waveform (mark_debug nets)"],
      intel: ["Programmer; Signal Tap", "quartus_pgm -c USB-Blaster -m jtag -o \"p;top.sof\"", "Signal Tap waveform"],
      lat: ["Radiant Programmer; Reveal", "pgrcmd -infile top.xcf", "Reveal waveform"] },
    { name: "Embedded software", what: "When the design contains a processor (a soft core in LUTs, or a hard ARM), its firmware is compiled against the hardware's memory map and loaded into block RAM or DDR (F06).",
      open: ["riscv-gcc, LiteX (VexRiscv), PicoRV32", "litex_bare_metal_demo; riscv64-unknown-elf-gcc", "firmware.bin in BRAM"],
      xil: ["Vitis (MicroBlaze, Zynq ARM)", "vitis: platform from .xsa, then an application", ".elf, BOOT.BIN"],
      intel: ["Nios V + Ashling RiscFree IDE", "niosv-app; cmake", ".elf, .hex"],
      lat: ["Lattice Propel (RISC-V)", "Propel SDK project", ".elf"] }
  ];

  function init(root) {
    var cur = 0, tool = "open";
    var pipe = el("div", { class: "flowpipe" });
    var body = el("div");
    function render() {
      pipe.innerHTML = "";
      STEPS.forEach(function (st, i) {
        pipe.appendChild(el("button", { type: "button", class: "flowstep" + (i === cur ? " on" : i < cur ? " done" : ""), html: "<small>" + (i + 1) + "</small>" + st.name, onclick: function () { cur = i; render(); } }));
      });
      var st = STEPS[cur], t = st[tool];
      var rows = TOOLS.map(function (tt) {
        var d = st[tt[0]];
        return "<tr" + (tt[0] === tool ? " class='cur'" : "") + "><td><b>" + tt[1] + "</b></td><td>" + d[0] + "</td><td><code>" + d[1].replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>") + "</code></td><td>" + d[2] + "</td></tr>";
      }).join("");
      body.innerHTML = "<p>" + st.what + "</p>" +
        "<div class='readout'><span>in " + TOOLS.filter(function (x) { return x[0] === tool; })[0][1] + ": <b>" + t[0] + "</b></span></div>" +
        "<div class='table-scroll'><table class='flowtab'><tr><th>Tool chain</th><th>Tool / files</th><th>Command</th><th>What to read</th></tr>" + rows + "</table></div>";
    }
    var seg = UI.seg(TOOLS, tool, function (v) { tool = v; render(); });
    var nav = el("div", { class: "btnrow" }, [
      el("button", { type: "button", class: "btn small", text: "← Previous", onclick: function () { cur = Math.max(0, cur - 1); render(); } }),
      el("button", { type: "button", class: "btn small primary", text: "Next step →", onclick: function () { cur = Math.min(STEPS.length - 1, cur + 1); render(); } })
    ]);
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(pipe);
    root.appendChild(nav);
    root.appendChild(body);
    UI.keys(root, { arrowright: function () { cur = Math.min(STEPS.length - 1, cur + 1); render(); }, arrowleft: function () { cur = Math.max(0, cur - 1); render(); } });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="flow"]').forEach(init);
  });
})();
