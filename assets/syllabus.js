/* Single source of truth for the course structure.
   Every module page added later should be registered here (set `page`). */
window.SYLLABUS = {
  tracks: [
    {
      id: "digital",
      code: "D",
      title: "Digital VLSI Design",
      blurb: "RTL design, verification and RTL-to-GDS on SKY130, GF180MCU and ASAP7.",
      phases: [
        {
          title: "Foundations",
          modules: [
            { n: 0, title: "Introduction to VLSI and the chip design flow", page: "digital/d00-intro-vlsi.html", topics: ["VLSI design flow: spec to GDSII", "Front-end vs back-end domains", "Moore's law and nanometre nodes", "FPGA vs ASIC vs SoC", "IP, subsystem and SoC-level verification", "Industry roles and what they ask for", "Where VLSI is heading: chiplets, 3D ICs, AI accelerators, open silicon"], lab: "A first open flow: one counter through RTL simulation, Yosys synthesis and gate-level simulation with the same testbench", sim: "3 simulations: design-flow explorer, Moore's-law plotter, ASIC vs FPGA cost crossover", tools: ["Icarus Verilog", "Yosys", "GTKWave"] },
            { n: 1, title: "Digital electronics", page: "digital/d01-digital-electronics.html", topics: ["Number systems", "Boolean algebra", "K-maps", "Combinational and sequential logic", "Universal gates", "Mux, demux, encoders, decoders", "Glitches and static/dynamic hazards", "Flip-flops", "Counters, shift registers", "Setup/hold basics", "Timing diagrams"], lab: "Gate-level adders, mux, decoder and comparator in Icarus + GTKWave", sim: "10 simulations: number converter, gates, Boolean prover, K-map solver, hazard explorer, adder/MUX/DEMUX/decoder, flip-flops, counters, setup/hold", tools: ["Icarus Verilog", "GTKWave"] },
            { n: 2, title: "CMOS basics and scripting", page: "digital/d02-cmos-basics.html", topics: ["MOSFET operation", "CMOS inverter", "NAND/NOR", "Propagation delay", "Dynamic and static power", "Linux, shell scripting, Git, Make", "Python and Perl basics", "Tcl: substitution, lists, arrays, strings", "Tcl procs, file I/O and regexp", "Tcl inside Yosys, OpenSTA and OpenROAD"], lab: "Inverter delay in ngspice; a Python script that runs all regressions and parses logs; Tcl scripts that parse a timing report and generate a floorplan script", sim: "7 simulations: MOSFET cross-section and I-V, inverter VTC, transistor-level gates, delay transient and ring oscillator, power, log parser, Tcl substitution stepper", tools: ["ngspice", "Python", "tclsh"] },
            { n: 3, title: "Verilog for RTL", page: "digital/d03-verilog-rtl.html", topics: ["Verilog vs VHDL", "Modules, data types, operators", "Modelling styles: gate, dataflow, behavioural, switch level", "always blocks, continuous assignment", "Blocking vs non-blocking", "Latches", "Parameters", "generate", "Synthesizable coding style", "FPGA habits vs ASIC habits"], lab: "8-bit ALU with flags, up/down counter, shift register; one 2:1 mux in four modelling styles, including CMOS switch level", sim: "7 simulations: literal and width explorer, four modelling styles of one mux, blocking vs non-blocking event stepper, latch-inference explorer, parameter/generate elaborator, 8-bit ALU with flags, FPGA-vs-ASIC habits quiz", tools: ["Icarus Verilog", "Verilator", "Yosys", "Verible"] },
            { n: 4, title: "SystemVerilog for design, FSMs", page: "digital/d04-systemverilog-fsm.html", topics: ["logic, always_ff, always_comb", "enums, structs", "Interfaces, packages", "Moore/Mealy machines", "State encoding", "Reset strategy"], lab: "Overlapping 1011 sequence detector, vending machine, traffic-light controller", sim: "5 simulations: what SystemVerilog catches, enum/struct explorer, FSM state-diagram animator, state-encoding comparator, reset strategy explorer", tools: ["Verilator", "GTKWave", "Icarus Verilog", "Yosys", "sv2v"] }
          ]
        },
        {
          title: "Architecture and SoC",
          modules: [
            { n: 5, title: "Datapath and arithmetic", page: "digital/d05-datapath-arithmetic.html", topics: ["CLA, Kogge-Stone adders", "Booth/Wallace multipliers", "MAC units", "Pipelining, retiming", "Fixed-point"], lab: "Pipelined 16-bit MAC; area/delay comparison in Yosys", sim: "5 simulations: carry-propagation visualiser (ripple vs CLA vs Kogge-Stone), parallel-prefix network explorer, Booth recoding and Wallace/Dadda tree, pipelining and retiming, fixed-point explorer", tools: ["Yosys", "Verilator", "Icarus Verilog"] },
            { n: 6, title: "Memories, FIFOs, CDC", page: "digital/d06-memories-fifo-cdc.html", topics: ["SRAM and register files", "Sync and async FIFO", "Metastability", "Gray code", "2-flop synchronizers", "Handshakes"], lab: "Async FIFO with Gray pointers, tested with metastability injection; pulse and req/ack synchronizers", sim: "6 simulations: 6T SRAM cell and array organisation, synchronous FIFO ring, metastability and MTBF, binary vs Gray sampling, two-clock async FIFO, pulse and handshake crossings", tools: ["Icarus Verilog", "Verilator", "GTKWave", "Yosys"] },
            { n: 7, title: "Computer architecture and RISC-V", page: "digital/d07-riscv-architecture.html", topics: ["RV32I ISA", "Single-cycle vs pipelined", "Hazards, forwarding", "Branch prediction", "Caches", "riscv-gcc, Spike, QEMU, riscv-tests"], lab: "Single-cycle RV32I core running C programs from riscv-gcc; register trace compared with QEMU after every instruction", sim: "5 simulations: RV32I encoder/decoder, single-cycle datapath, 5-stage pipeline with hazards and forwarding, branch predictors, cache simulator", tools: ["riscv-gcc", "QEMU", "Spike", "Icarus Verilog", "Yosys"] },
            { n: 8, title: "On-chip buses", page: "digital/d08-on-chip-buses.html", topics: ["APB, AHB", "AXI4-Lite, AXI4", "Channels, handshakes, bursts, IDs", "Bridges", "Arbitration", "Address decoding"], lab: "AXI4-Lite slave register block, AHB-to-APB bridge", sim: "AXI valid/ready handshake timeline", tools: ["Verilator", "cocotb"] },
            { n: 9, title: "Peripherals, SoC integration, FPGA", page: "digital/d09-peripherals-soc-fpga.html", topics: ["UART frame, baud generator, oversampling", "SPI modes", "I2C: start/stop, ACK, clock stretching, multi-master arbitration", "GPIO, timers, interrupts", "Memory map, boot ROM", "Memory controller and DDR basics", "FPGA flow, constraints", "OpenOCD debug"], lab: "UART (16x oversampling), SPI master and GPIO/timer on APB, driven by a boot-ROM sequencer; four self-checking testbenches; bitstream for an iCE40 UP5K (iCEBreaker) that reads its SPI flash ID", sim: "5 simulations: UART/SPI/I2C waveform generator, baud generator and clock mismatch, timer interrupts, SoC boot sequence, DRAM command scheduling", tools: ["Icarus Verilog", "Verilator", "Yosys", "nextpnr", "OpenOCD"] }
          ]
        },
        {
          title: "Verification",
          modules: [
            { n: 10, title: "Verification fundamentals", page: "digital/d10-verification-fundamentals.html", topics: ["IP vs subsystem vs SoC-level verification", "Verification plan", "DUT", "Verilog testbench basics: stimulus, self-checking, tasks, file I/O", "Directed vs random tests", "Layered testbench: generator, driver, monitor, scoreboard", "Reference models", "Mutation testing and continuous integration"], lab: "The D06 FIFO verified three ways: a vector-file testbench, a layered SystemVerilog testbench (directed, random, biased) and the same in cocotb; four injected bugs, a directed-vs-random bug matrix, a seed regression, mutation testing with a score gate and a GitHub Actions CI workflow", sim: "5 simulations: IP/subsystem/SoC explorer, print-only vs self-checking testbench, directed vs random bug hunt with coverage, layered-testbench transaction flow, mutation-testing explorer with the lab's real results", tools: ["Icarus Verilog", "Verilator", "cocotb"] },
            { n: 11, title: "SystemVerilog verification", page: "digital/d11-systemverilog-verification.html", topics: ["OOP: classes, inheritance, polymorphism", "Mailboxes", "Constrained-random", "Functional and code coverage", "SVA"], lab: "Constrained-random testbench for a pipelined ALU: transaction classes with constraints, generator/driver/monitor/scoreboard joined by mailboxes, four covergroups from a verification plan, six bound assertions; rand, corner and coverage-closure tests against four injected bugs, a bug matrix, a seed sweep and code coverage", sim: "4 simulations: polymorphism and mailbox threads, what randomize() produces, coverage closure, assertions on a waveform", tools: ["Verilator", "z3", "EDA Playground"] },
            { n: 12, title: "UVM", page: "digital/d12-uvm.html", topics: ["Components, phases", "Sequences/sequencers", "Factory, config_db", "TLM ports", "Virtual sequences", "Reporting"], lab: "UVM environment for the D09 UART, in pyuvm and in SystemVerilog UVM: host and line agents (one active, one passive), scoreboard with analysis FIFOs, coverage, five tests made by factory overrides and virtual sequences, and a bug matrix of five planted bugs", sim: "4 simulations: phases on the component tree, the sequence-driver handshake with arbitration, factory overrides and config_db lookups, objections and drain time", tools: ["pyuvm", "cocotb", "Icarus Verilog", "Verilator", "UVM 2020"] },
            { n: 13, title: "UVM RAL and protocol VIP", page: "digital/d13-uvm-ral-vip.html", topics: ["Register model", "Frontdoor/backdoor access", "AXI4-Lite and APB agents", "Scoreboards", "Coverage closure, regression", "Linux regression scripts and triage"], lab: "Verify the D08 AXI4-Lite and APB4 register blocks with pyuvm RAL, catch an early response and close byte-strobe coverage", sim: "Register mirror vs DUT, bus timing and byte-strobe coverage", tools: ["pyuvm", "cocotb", "Icarus Verilog"] },
            { n: 14, title: "Formal and high-speed protocols", page: "digital/d14-formal-protocols.html", topics: ["SymbiYosys proofs", "Cover properties and counterexamples", "Ethernet MAC, CRC-32 and FCS", "PCIe TLP/DLLP", "USB, CXL"], lab: "Prove ordering and flags on the D06 synchronous FIFO and test an Ethernet FCS checker with cocotb", sim: "FIFO trace search and live Ethernet CRC-32 calculator", tools: ["SymbiYosys", "Yosys", "Z3", "cocotb", "Icarus Verilog"] }
          ]
        },
        {
          title: "Implementation and sign-off",
          modules: [
            { n: 15, title: "Synthesis, LEC, GLS and CDC sign-off", topics: ["Liberty", "SDC constraints", "Technology mapping", "Optimisation", "Equivalence checking", "Gate-level simulation with SDF", "Lint, CDC and RDC structural checks", "Waivers and sign-off reports (SpyGlass, Questa CDC)"], lab: "Synthesize RV32I in Yosys; eqy equivalence; GLS in Icarus; structural CDC/RDC check of the D06 synchronizers and async FIFO, with a waiver file", sim: "RTL-to-gates mapping viewer", tools: ["Yosys", "eqy", "Icarus Verilog", "Verilator"] },
            { n: 16, title: "Static timing analysis", topics: ["Setup/hold, slack", "Clock skew, jitter, uncertainty", "False and multicycle paths", "OCV/derates", "Corners, multi-corner multi-mode (MCMM)", "CRPR", "Graph-based vs path-based analysis", "Signal integrity: crosstalk delay and noise"], lab: "OpenSTA on RV32I; fix a failing path at the ss corner", sim: "Setup/hold slack calculator with timing diagram", tools: ["OpenSTA"] },
            { n: 17, title: "DFT", topics: ["Stuck-at and transition faults", "Scan insertion", "ATPG", "Fault coverage", "MBIST", "JTAG/boundary scan", "ATE pattern formats: STIL, WGL", "Pattern count and test time"], lab: "Scan insertion and ATPG with Fault; report coverage; export the patterns as STIL for a tester", sim: "Scan-chain shift/capture animation", tools: ["Fault", "OpenROAD"] },
            { n: 18, title: "Floorplan and power plan", topics: ["PDKs and foundry deliverables", "Die/core sizing", "Utilisation", "Hierarchical vs flat floorplanning", "IO, pin and macro placement", "PDN rings and straps", "IR drop, static and dynamic", "Floorplan Tcl in OpenROAD"], lab: "OpenROAD floorplan with an SRAM macro; PDNSim IR report", sim: "Interactive IR-drop heat map", tools: ["OpenROAD", "PDNSim", "OpenRAM"] },
            { n: 19, title: "Placement and CTS", topics: ["Global/detailed placement", "Congestion estimation and fixes", "Timing-driven placement", "ML-assisted placement (concepts)", "Clock tree synthesis", "H-tree vs mesh vs spine", "Skew, insertion delay", "Clock gating and power-aware CTS", "CTS across corners (MCMM)"], lab: "Placement + CTS; compare skew across CTS settings", sim: "H-tree clock distribution and skew", tools: ["OpenROAD"] },
            { n: 20, title: "Routing and sign-off", topics: ["Global/detailed routing", "DRC, LVS, antenna", "Crosstalk/SI", "SPEF extraction, post-layout simulation", "Sign-off STA and power", "Thermal analysis and hotspots", "ESD protection", "Design for manufacturability (DFM): fill, via doubling, litho checks"], lab: "Full OpenLane run: DRC/LVS clean, timing at 3 corners", sim: "Maze-router step-through", tools: ["OpenLane 2", "Magic", "KLayout", "Netgen"] },
            { n: 21, title: "Low-power and advanced nodes", topics: ["Clock gating", "Multi-Vt", "Power gating", "Multi-voltage and UPF concepts", "Dynamic voltage and frequency scaling", "FinFET effects", "Double patterning", "7/5/3 nm challenges", "Multi-die and 3D-IC physical design"], lab: "Same design on SKY130 vs ASAP7: compare area, timing, power", sim: "Dynamic and leakage power calculator", tools: ["OpenROAD-flow-scripts", "ASAP7"] }
          ]
        }
      ],
      projects: [
        ["D1", "FSM suite: sequence detector, vending machine, traffic light, digital lock", "Beginner"],
        ["D2", "UART, SPI and I2C controllers with APB interface", "Intermediate"],
        ["D3", "RV32I 5-stage pipelined RISC-V core", "Advanced"],
        ["D4", "Mini RISC-V SoC", "Industry"],
        ["D5", "AXI4-Lite UVM environment with RAL", "Industry"],
        ["D6", "AHB and APB protocol verification", "Advanced"],
        ["D7", "Ethernet MAC frame verification", "Industry"],
        ["D8", "Formally verified async FIFO", "Advanced"],
        ["D9", "RTL-to-GDS of an 8-bit ALU or comparator", "Intermediate"],
        ["D10", "Full-chip RTL-to-GDS of the D4 SoC", "Industry"],
        ["D11", "Systolic-array matrix-multiply accelerator", "Industry"],
        ["D12", "Physical design study: floorplan and CTS sweeps", "Advanced"],
        ["D13", "Flow automation scripts", "Intermediate"],
        ["D14", "Router 1x3: RTL, verification and block-level physical design", "Advanced"],
        ["D15", "UART and I2C controllers taken from RTL to GDS", "Intermediate"],
        ["D16", "Pipelined adder and multiplier: RTL to GDS, timing study", "Advanced"],
        ["D17", "Physical verification of the RV32I core: DRC, LVS, antenna", "Advanced"]
      ]
    },
    {
      id: "fpga",
      code: "F",
      title: "FPGA Engineering",
      blurb: "FPGA architecture, vendor and open tool flows, constraints, timing closure, board bring-up, interfaces, soft processors and prototyping: the skills FPGA job postings ask for.",
      phases: [
        {
          title: "FPGA fundamentals",
          modules: [
            { n: 1, title: "FPGA architecture and the FPGA flow", page: "fpga/f01-fpga-architecture-flow.html", topics: ["FPGA vs CPLD vs ASIC", "LUTs, carry chains, flip-flops", "Block RAM, DSP, clocking, I/O banks", "Synthesis, place & route, bitstream", "Vivado, Quartus, Radiant vs Yosys/nextpnr", "Pin and clock constraints (PCF, XDC, SDC)", "Utilisation and timing reports", "Vivado non-project Tcl flow"], lab: "UART 'Hello FPGA' on an iCE40 UP5K: Icarus testbench, Yosys + nextpnr + icepack, utilisation/Fmax reports, resource-mapping study; the same design as a Vivado Tcl + XDC build for an Arty A7", sim: "5 simulations: LUT explorer, LUT-cost estimator, FPGA fabric explorer, tool flow by vendor, critical-path and Fmax builder", tools: ["Yosys", "nextpnr", "icestorm", "Icarus Verilog", "Vivado (Tcl)"] },
            { n: 2, title: "VHDL for FPGA design", page: "fpga/f02-vhdl-fpga-design.html", topics: ["Entity, architecture, libraries", "std_logic, numeric_std", "Processes, signals vs variables", "FSMs in VHDL", "Generics, generate", "VHDL testbenches", "Mixed Verilog/VHDL designs"], lab: "UART receiver and command FSM in VHDL with a Verilog transmitter: GHDL testbenches, bug injection, mixed-language simulation, and a bitstream through the Yosys ghdl plugin", sim: "5 simulations: SystemVerilog/VHDL translator, std_logic resolution, type conversion, signals and variables, UART receiver FSM", tools: ["GHDL", "Yosys", "nextpnr", "Icarus Verilog", "GTKWave"] },
            { n: 3, title: "Constraints and timing closure", page: "fpga/f03-constraints-timing-closure.html", topics: ["create_clock, generated clocks", "Input/output delays", "False and multicycle paths", "CDC constraints, ASYNC_REG", "Reading WNS/TNS reports", "Pipelining, retiming, floorplanning", "Tcl scripting in Vivado"], lab: "Constrain a two-clock design, read the timing report, close timing on a failing path", sim: "5 simulations: slack and I/O-delay timing diagrams, clock-edge explorer, timing doctor, pipeline planner, closure cockpit", tools: ["Yosys", "nextpnr", "Python", "Vivado (Tcl)"] },
            { n: 4, title: "Board bring-up and on-chip debug", page: "fpga/f04-board-bring-up-debug.html", topics: ["JTAG and configuration modes", "Clock and reset bring-up", "Embedded logic analyzers: ILA, Signal Tap, LiteScope", "Oscilloscope and logic analyzer use", "Debug methodology and test reports"], lab: "Bring up an iCEBreaker step by step; a JTAG TAP and an 8-probe logic analyzer in RTL find a bouncing-button bug, debugged with real OpenOCD on a Verilator board model (remote_bitbang), sigrok protocol decoding, and a generated bring-up test report", sim: "5 simulations: configuration-time explorer, JTAG TAP state machine, ILA trigger explorer, logic analyzer and oscilloscope, bring-up doctor", tools: ["OpenOCD", "Verilator", "sigrok-cli", "openFPGALoader", "Yosys", "nextpnr"] }
          ]
        },
        {
          title: "Interfaces and systems",
          modules: [
            { n: 5, title: "Peripheral interfaces and IP integration", topics: ["UART, SPI, I2C, MDIO, GPIO", "AXI4-Lite and AXI-Stream IP", "Register maps and documentation", "IP catalogs and packaging", "Interface validation"], lab: "SPI and I2C masters with an AXI4-Lite register block; validate against sensor models", sim: "UART / SPI / I2C / MDIO waveform generator", tools: ["Verilator", "cocotb", "Yosys"] },
            { n: 6, title: "Soft processors and embedded systems", topics: ["MicroBlaze, Nios V vs VexRiscv, PicoRV32", "LiteX SoC builder", "Memory map, interrupts, boot", "Vitis and the hardware platform (.xsa)", "Firmware in block RAM"], lab: "LiteX SoC with a VexRiscv core and UART; bare-metal C firmware", sim: "SoC memory-map and bus-transaction explorer", tools: ["LiteX", "riscv-gcc", "Verilator"] },
            { n: 7, title: "Memory and high-speed interfaces", topics: ["DDR3/DDR4 controllers (MIG, LiteDRAM)", "SerDes: 8b/10b, CDR, eye diagrams", "PCIe basics", "Ethernet MAC/PHY: RGMII, XGMII, XAUI", "Legacy telecom buses: UTOPIA, POS-PHY", "JESD204 for ADCs"], lab: "DDR memory test and Ethernet frame loopback in simulation", sim: "SerDes eye diagram and 8b/10b encoder", tools: ["LiteDRAM", "LiteEth", "Verilator"] },
            { n: 8, title: "High-speed data acquisition", topics: ["ADC interfaces: LVDS, DDR capture, IDELAY", "Filtering and decimation", "DMA and buffering", "Storage architectures", "Throughput and latency budgets"], lab: "Capture a simulated ADC stream, decimate, buffer in a FIFO and stream it out", sim: "DAQ throughput and buffer-depth calculator", tools: ["Verilator", "cocotb", "Python"] }
          ]
        },
        {
          title: "Prototyping, verification and practice",
          modules: [
            { n: 9, title: "FPGA prototyping and emulation", topics: ["SoC prototyping (HAPS-style)", "Emulation (ZeBu-style)", "Partitioning across FPGAs", "Clock and memory conversion", "HW/SW co-verification", "Regressions and triage"], lab: "Prototype the D-track RISC-V SoC on an FPGA; boot firmware; run a regression", sim: "Multi-FPGA partitioning and pin-multiplexing explorer", tools: ["Verilator", "LiteX", "Yosys"] },
            { n: 10, title: "Verification for FPGA designs", topics: ["cocotb testbenches", "UVM-style environments", "Hardware-in-the-loop tests", "Regression in CI"], lab: "cocotb regression for the F05 peripherals in CI", sim: "Regression dashboard and failure triage", tools: ["cocotb", "pyuvm", "Verilator"] },
            { n: 11, title: "Automation, AI tools and engineering reports", topics: ["Tcl and Python build automation", "Log parsing and report generation", "Using AI assistants and checking their output", "Design, register and test documentation"], lab: "Scripted build + report generator; review AI-written RTL against a testbench", sim: "AI-generated RTL bug hunt", tools: ["Python", "Tcl", "Make"] }
          ]
        }
      ],
      projects: [
        ["F1", "UART, SPI and I2C peripheral set on an iCE40 board", "Beginner"],
        ["F2", "AXI4-Lite register IP packaged for Vivado and LiteX", "Intermediate"],
        ["F3", "LiteX SoC with VexRiscv, firmware and a custom peripheral", "Intermediate"],
        ["F4", "Data acquisition pipeline: ADC capture, decimation, FIFO, streaming", "Advanced"],
        ["F5", "Timing-closure study: from failing to 2x Fmax", "Advanced"],
        ["F6", "FPGA prototype of the D4 RISC-V SoC with a regression suite", "Industry"]
      ]
    },
    {
      id: "analog",
      code: "A",
      title: "Analog VLSI Design",
      blurb: "Analog and mixed-signal circuit design, layout and sign-off on SKY130, GF180MCU, IHP SG13G2 and ASAP7.",
      phases: [
        {
          title: "Fundamentals",
          modules: [
            { n: 1, title: "Circuit analysis", page: "analog/a01-circuit-analysis.html", topics: ["Network theorems, ideal sources", "KCL/KVL", "RC/RL circuits", "Superposition, Thevenin, Norton", "First/second-order responses", "Laplace, poles and zeros", "Bode plots"], lab: "Step and AC response of RC, RL, RLC in ngspice and Xschem; a script checks 46 results against hand analysis", sim: "7 simulations: sources and maximum power, KCL/KVL nodal solver, superposition and Thevenin/Norton, RC/RL transients, RLC step response with poles, s-plane pole-zero explorer, Bode plotter", tools: ["ngspice", "Xschem"] },
            { n: 2, title: "Semiconductor devices and MOSFETs", page: "analog/a02-semiconductor-devices.html", topics: ["PN junction", "CMOS cross-section", "MOSFET regions, square law", "Channel-length modulation, body effect", "Subthreshold, short-channel effects", "Small-signal model (gm, ro, gmb)", "Diode models and circuits: rectifiers, limiters, doublers", "Bipolar transistor: gm, rπ, Early effect"], lab: "Diode 60 mV/decade, rectifier ripple, MOSFET ID, gm and ro in ngspice; 8 checks against hand analysis", sim: "2 simulations: rectifiers and limiters, MOSFET channel and I-V curves", tools: ["ngspice"] },
            { n: 3, title: "Op-amps and their specifications", page: "analog/a03-opamps.html", topics: ["Ideal op-amp characteristics", "Inverting, non-inverting", "Integrator, filters", "PSRR, CMRR, GBW", "Slew rate, input offset", "THD, noise figure", "Precision rectifier, log amplifier", "Input bias currents, finite bandwidth"], lab: "Behavioural op-amp in ngspice: closed-loop gain error, bandwidth, offset and slew rate; 4 checks", sim: "Op-amp explorer: finite gain, finite bandwidth, slew rate", tools: ["ngspice"] },
            { n: 4, title: "Digital basics for analog designers, scripting", page: "analog/a04-digital-for-analog.html", topics: ["CMOS logic gates", "Inverter as an amplifier, noise margins", "Latches, switches", "Charge injection, non-overlapping clocks", "Python for sweeps and plots", "Linux and Git"], lab: "Inverter VTC, gain and noise margins, switch on-resistance in ngspice (15 checks); Python script generating and running a 10-netlist sweep", sim: "4 simulations: static CMOS gates, inverter VTC with gain and noise margins, MOS/transmission-gate switches, latch regeneration", tools: ["ngspice", "Python", "Git"] }
          ]
        },
        {
          title: "Core analog circuits",
          modules: [
            { n: 5, title: "Single-stage amplifiers and gm/Id", page: "analog/a05-single-stage-amplifiers.html", topics: ["CS with/without degeneration", "CG, CD, cascode", "Mid-band gain, Rin, Rout", "gm/Id, fT, intrinsic gain", "Sizing flow with gm/ID lookup tables", "Biasing techniques", "Impedances by inspection", "Bipolar counterparts: CE, CB, emitter follower"], lab: "CS, degenerated CS, CG, source follower, cascode in ngspice; gm/ID lookup tables from a BSIM4 sweep, a transistor sized from them and checked; 17 checks", sim: "2 simulations: gain and impedance calculator for six stages, gm/ID sizing explorer on the lab's sweep data", tools: ["ngspice"] },
            { n: 6, title: "Current mirrors and biasing", page: "analog/a06-current-mirrors.html", topics: ["Simple, cascode, wide-swing cascode", "Wilson mirror", "Rout with channel-length modulation", "Matching", "Beta-multiplier", "Cascode current sources", "Proper scaling, bipolar mirrors", "Current amplifiers (coming soon)"], lab: "Simple and cascode 1:2 mirrors in ngspice: copy error and output resistance; 5 checks", sim: "IOUT vs VOUT for simple and cascode mirrors", tools: ["ngspice"] },
            { n: 7, title: "Differential pairs", page: "analog/a07-differential-pairs.html", topics: ["Large- and small-signal analysis", "Differential output derivation", "Active load", "5-transistor OTA", "CMRR, offset", "Pelgrom mismatch, Monte Carlo", "Ideal differential amplifier characteristics (coming soon)", "CMOS differential amplifier parameters: ICMR, slew rate, PSRR, noise (coming soon)", "Cascode differential amplifier (coming soon)"], lab: "MOS pair gain and turn-off point, 5-transistor OTA gain, and a 900-run Monte Carlo of the OTA offset against Pelgrom's law in ngspice; 6 checks", sim: "2 simulations: differential-pair transfer curve (MOS and bipolar), Monte Carlo offset histogram with yield", tools: ["ngspice"] },
            { n: 8, title: "Frequency response and noise", page: "analog/a08-frequency-response.html", topics: ["Miller effect", "Poles by inspection", "High-frequency MOS/bipolar models, fT", "Dominant pole", "Zero-value time constants", "Thermal and flicker noise", "Input-referred noise", "Noise figure"], lab: "CS stage bandwidth in ngspice vs exact, dominant-pole and Miller estimates", sim: "CS stage Bode plot: exact vs Miller estimate", tools: ["ngspice"] },
            { n: 9, title: "Feedback and stability", page: "analog/a09-feedback-stability.html", topics: ["Feedback topologies", "Sense and return, loading effects", "Loop gain", "Gain desensitization, bandwidth extension", "Phase and gain margin", "Miller compensation", "Pole splitting", "RHP zero"], lab: "Closed-loop gain, bandwidth and phase margin (K = 0.1 and K = 1) in ngspice; 6 checks", sim: "Loop gain, phase margin and step response", tools: ["ngspice"] },
            { n: 10, title: "Op-amp design", page: "analog/a10-opamp-design.html", topics: ["Two-stage Miller op-amp", "GBW and slew rate", "RHP zero, nulling resistor, phase margin", "Design-to-spec sizing procedure", "Folded cascode, telescopic", "Fully differential op-amps, CMFB", "Output amplifiers: class A, B, AB", "Systematic and random offset", "CMRR and PSRR of two-stage op-amps (coming soon)"], lab: "Two-stage Miller op-amp designed to spec, folded-cascode OTA, fully differential telescopic OTA with CMFB in ngspice; Monte Carlo offset of the two-stage op-amp, first vs second stage; 11 checks", sim: "2 simulations: two-stage design-to-spec calculator with Bode plot, class A/B/AB output stages", tools: ["ngspice", "Python"] },
            { n: 11, title: "References", page: "analog/a11-references.html", topics: ["PTAT and CTAT", "Bandgap reference: op-amp and self-biased", "Start-up circuits", "Temperature coefficient", "Curvature and trimming", "PSRR, line regulation, minimum supply"], lab: "VBE and delta-VBE from -40 to 125 °C; self-biased bandgap with start-up: drift, start-up, minimum supply, PSRR in ngspice; 17 checks", sim: "2 simulations: PTAT + CTAT bandgap temperature sweep, the two operating points of a self-biased core", tools: ["ngspice", "Python"] },
            { n: 12, title: "Power management", page: "analog/a12-power-management.html", topics: ["LDO architecture", "Output regulation", "Line/load regulation", "PSRR, loop stability, ESR zero", "Load transients", "Dropout", "Buck converter basics: ripple, CCM/DCM, efficiency"], lab: "PMOS LDO: loop gain and phase margin at light and full load, output impedance, load step, PSRR, dropout; open-loop synchronous buck: output, ripple, efficiency; 12 checks", sim: "2 simulations: LDO loop gain and load-step response, buck converter waveforms (CCM/DCM)", tools: ["ngspice", "Python"] }
          ]
        },
        {
          title: "Data converters and clocking",
          modules: [
            { n: 13, title: "Comparators and switched capacitors", page: "analog/a13-comparators-switched-capacitors.html", topics: ["StrongARM latch", "Decision time, metastability", "Offset, kickback", "Sampling switches", "kT/C noise, jitter", "Bootstrapped switches", "Sample-and-hold", "Switched-capacitor integrators and gain stages"], lab: "StrongARM comparator: decision time, kickback and a 600-run Monte Carlo offset; NMOS vs bootstrapped sample-and-hold with FFT; kT/C noise; SC resistor, integrator and gain stage in ngspice; 15 checks", sim: "3 simulations: StrongARM decision, sample-and-hold with kT/C noise and spectrum, switched-capacitor integrator phase by phase", tools: ["ngspice", "Python"] },
            { n: 14, title: "Nyquist data converters", page: "analog/a14-nyquist-data-converters.html", topics: ["R-2R, current-steering, capacitive DACs", "SAR, flash, pipeline ADCs", "INL, DNL", "SNDR, ENOB, SFDR"], lab: "R-2R, current-steering and capacitive DACs; SAR logic in Verilog; FFT-based ENOB in Python, 15 checks", sim: "INL/DNL explorer, SAR binary search, FFT/ENOB", tools: ["ngspice", "Python", "OpenLane 2"] },
            { n: 15, title: "Oversampling converters", page: "analog/a15-oversampling-converters.html", topics: ["Quantisation noise", "Noise shaping", "Sigma-delta modulators", "SNDR", "Decimation"], lab: "2nd-order switched-capacitor sigma-delta modulator; CIC decimator in Verilog; SNDR in Python, 12 checks", sim: "Sigma-delta bit stream, noise-shaped spectrum, decimation filter", tools: ["ngspice", "Python"] },
            { n: 16, title: "PLLs, high-speed I/O and RF", page: "analog/a16-plls-high-speed-io-rf.html", topics: ["Ring and LC VCOs", "Phase noise", "PFD, charge pump, loop filter", "PLL dynamics", "SerDes: CTLE, CDR, eye diagram, jitter", "PCIe/USB/Ethernet/MIPI PHYs", "AFE, LNA basics", "On-chip inductors and transmission lines", "EM simulation: L, Q and S-parameters"], lab: "Ring VCO tuning curve; charge-pump PLL lock and step response; CTLE frequency response; eye and bang-bang CDR in Python; spiral inductor L, R and Q by PEEC, 15 checks", sim: "PLL lock transient, PLL phase noise and jitter, eye diagram with CTLE", tools: ["ngspice", "Python", "FastHenry", "openEMS", "IHP SG13G2"] }
          ]
        },
        {
          title: "Layout and sign-off",
          modules: [
            { n: 17, title: "Analog layout I", topics: ["Layout flow", "Schematic vs layout", "CMOS cross-section in layout", "Floorplanning, placement", "Common centroid, interdigitation", "Dummies, guard rings, well proximity"], lab: "Common-centroid diff pair and mirror in Magic", sim: "Gradient mismatch vs matching pattern", tools: ["Magic", "KLayout"] },
            { n: 18, title: "Analog layout II", topics: ["Routing, shielding", "Electromigration, IR drop", "Antenna, latch-up", "ESD basics", "DRC errors and fixes", "LVS debugging"], lab: "Op-amp layout; DRC and LVS clean", sim: "Wire width vs EM current-density checker", tools: ["Magic", "KLayout", "Netgen"] },
            { n: 19, title: "Post-layout verification", topics: ["Parasitic extraction", "Post-layout simulation", "PVT corners", "Monte Carlo mismatch", "Automated characterisation", "Mapping to Spectre/HSPICE and Calibre", "Simulator scripting: OCEAN/SKILL beside Python"], lab: "Extracted op-amp vs schematic across 5 corners", sim: "Pre- vs post-layout GBW with parasitics", tools: ["Magic", "ngspice", "CACE"] },
            { n: 20, title: "Advanced nodes and FinFET", topics: ["FinFET device behaviour", "Quantised width", "Layout-dependent effects", "Self-heating", "Multi-patterning", "Design at 2-12 nm"], lab: "FinFET I-V and gm/Id with ASAP7 BSIM-CMG models", sim: "Planar vs FinFET I-V comparison", tools: ["ngspice", "OpenVAF", "ASAP7"] }
          ]
        },
        {
          title: "Modelling and mixed-signal verification",
          modules: [
            { n: 21, title: "Behavioural modelling and mixed-signal verification", topics: ["Verilog-A models", "Real-number models (SystemVerilog real, wreal)", "Model vs transistor correlation", "Mixed-signal co-simulation: analog + digital", "UVM-AMS concepts", "Top-level AMS checks: power-up, trims, digital control"], lab: "Verilog-A and real-number models of the A07 OTA and the A13 comparator, correlated with transistor level; SAR ADC co-simulated with its Verilog control logic", sim: "Transistor vs behavioural model: accuracy and run time", tools: ["OpenVAF", "ngspice", "Verilator", "Icarus Verilog"] }
          ]
        }
      ],
      projects: [
        ["A1", "Amplifier and mirror characterisation pack", "Basic"],
        ["A2", "Two-stage Miller op-amp", "Intermediate"],
        ["A3", "Folded-cascode op-amp to an industry interview spec", "Advanced"],
        ["A4", "Bandgap voltage reference", "Intermediate"],
        ["A5", "Low-dropout regulator", "Advanced"],
        ["A6", "8-bit SAR ADC", "Industry"],
        ["A7", "2nd-order sigma-delta modulator", "Industry"],
        ["A8", "Charge-pump PLL with ring VCO", "Industry"],
        ["A9", "2.4 GHz LNA and LC VCO (IHP SG13G2)", "Industry"],
        ["A10", "SerDes receiver front end: CTLE", "Industry"],
        ["A11", "Analog layout portfolio", "Intermediate"],
        ["A12", "Mixed-signal SAR ADC: behavioural models and co-simulation", "Industry"]
      ]
    }
  ]
};
