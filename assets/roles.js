/* ASIC, Analog VLSI and RF job roles mapped to course modules.
   Skills are the requirements that recur in ASIC, analog and RF job descriptions at Indian design centres (2026).
   status: y = covered by a module you can open now, p = partly covered now and finished by a planned module
           (for RF: the theory is on the RF page, hands-on work still to come),
           n = in a planned module, g = gap: not in the syllabus yet.
   {D03} style tokens become module links (or plain names for modules not yet written).
   {R3} style tokens link to topic 3 of the RF engineering page (rf.html#r3). */
window.ROLES = {
  // the ten topics of rf.html, in order: keep in step with the section ids r1..r10 there
  rfTopics: ["Electronics fundamentals", "RF fundamentals", "Impedance matching", "RF components", "RF system architecture",
    "RF simulation", "RF PCB design", "Testing and validation", "Debugging and troubleshooting", "Industry-oriented projects"],
  tracks: [
    {
      id: "asic", title: "ASIC roles (digital chip design)", short: "ASIC", track: "digital",
      intro: "A digital chip passes through a chain of specialist teams, and most freshers join one of them. Product companies (Intel, Qualcomm, NVIDIA, AMD, TI, Samsung) and design-services firms (Tessolve, eInfochips, LTTS, HCLTech, Mirafra) hire for all six roles below. The Digital VLSI track is built along the same chain: design (D01–D09), verification (D10–D14), implementation and sign-off (D15–D21).",
      roles: [
        {
          id: "rtl", title: "RTL / front-end design engineer",
          aka: "ASIC design engineer, RTL design engineer, SoC design engineer, IP design engineer",
          does: "Turns a specification into micro-architecture and synthesizable Verilog/SystemVerilog, runs lint and CDC checks, integrates IP blocks and works with verification and physical-design teams to close bugs and timing.",
          start: ["D01", "D03", "D04", "D06"],
          skills: [
            ["Digital logic, sequential design, setup/hold basics", "y", "{D01}: Boolean logic, K-maps, flip-flops, timing diagrams"],
            ["Verilog / SystemVerilog RTL, synthesizable coding style", "y", "{D03} (always blocks, blocking vs non-blocking, latches), {D04} (always_ff/always_comb, enums, interfaces, packages)"],
            ["FSM design and reset strategy", "y", "{D04}: Moore/Mealy, state encoding, sequence detector, vending machine, traffic-light labs"],
            ["Lint-clean RTL", "y", "Verilator lint is a step in every lab from {D01} to {D07}; {D03} lab finds and fixes an inferred latch"],
            ["Datapath, arithmetic and pipelining", "y", "{D05}: CLA and Kogge-Stone adders, Booth/Wallace multipliers, pipelined MAC, retiming, area/delay in Yosys"],
            ["Memories, FIFOs and clock domain crossing", "y", "{D06}: SRAM and register files, async FIFO with Gray pointers, 2-flop, pulse and req/ack synchronizers"],
            ["Computer architecture, RISC-V", "y", "{D07}: RV32I core running C programs, hazards, forwarding, caches"],
            ["AMBA buses: AXI, AHB, APB", "y", "{D08}: APB, AHB-Lite, AXI4 and AXI4-Lite; lab: AXI4-Lite register block, AHB-to-APB bridge, round-robin arbiter"],
            ["SoC integration: UART, SPI, I2C, interrupts, memory map", "y", "{D09}: UART, SPI and GPIO/timer with interrupts on APB, memory map, boot ROM, I2C protocol; UART transmitter in {F01}"],
            ["Synthesis awareness: area, timing and power trade-offs", "p", "{D05} compares adder and multiplier area/delay in Yosys; full synthesis with Liberty and SDC in {D15}"],
            ["Low-power RTL: clock gating, power intent (UPF)", "n", "{D21}: clock gating, multi-Vt, power gating, UPF concepts"],
            ["Linux, Git, Python and Tcl scripting", "y", "{D02}: Linux, Git, Make, Python, Tcl and Perl basics; regression runner lab"],
            ["Tool-based CDC/RDC sign-off (SpyGlass-class)", "p", "{D06} teaches the synchronizer structures the tools check for; structural CDC/RDC checks, waivers and the SpyGlass / Questa CDC equivalents in {D15}"]
          ]
        },
        {
          id: "dv", title: "Design verification (DV) engineer",
          aka: "Verification engineer, ASIC/SoC verification engineer, UVM engineer",
          does: "Proves the RTL works before tape-out: writes the verification plan, builds SystemVerilog/UVM testbenches, writes constrained-random tests, assertions and coverage, and debugs failures with designers. The largest hiring role for freshers in India.",
          start: ["D03", "D04", "D06", "D07"],
          skills: [
            ["Self-checking testbenches and waveform debug", "y", "Every lab from {D01} to {D07} uses a self-checking testbench, GTKWave and log checks"],
            ["Reference-model comparison", "y", "{D07}: the RISC-V core's register trace is compared with QEMU after every instruction"],
            ["Regressions and log analysis in Python", "y", "{D02}: Python regression runner and log parser"],
            ["Verification plan, layered testbench, scoreboard", "y", "{D10}: generator, driver, monitor, scoreboard; layered testbench for the FIFO"],
            ["SystemVerilog OOP, constrained-random, functional coverage", "y", "{D11}: classes, mailboxes, constraints, covergroups"],
            ["SystemVerilog assertions (SVA)", "p", "{D11} (SVA), {D14} (formal proofs with SymbiYosys)"],
            ["UVM: agents, sequences, factory, config_db, TLM", "y", "{D12}: UVM environment for a UART in pyuvm and SystemVerilog UVM (Verilator): agents, virtual sequences, factory overrides, bug matrix"],
            ["UVM RAL and protocol VIP (AXI, APB)", "y", "{D13} covers the register model, AXI4-Lite and APB agents, coverage closure and regression triage"],
            ["Formal verification", "y", "{D14} proves FIFO safety properties and explores cover traces and counterexamples with SymbiYosys"],
            ["Protocols: Ethernet, PCIe, USB", "p", "{D14} tests an Ethernet FCS checker and introduces PCIe TLP/DLLP, USB and CXL transactions"],
            ["Gate-level simulation with SDF", "n", "{D15}: GLS in Icarus"],
            ["C for SoC tests", "p", "{D07} compiles C programs with riscv-gcc and runs them on the core; boot code in {D09}"],
            ["Python verification with cocotb", "y", "{D02} introduces cocotb; {D10}: a layered cocotb testbench; {D12}: UVM in Python with pyuvm; cocotb environments in {F10}"]
          ]
        },
        {
          id: "sta", title: "Synthesis and STA engineer",
          aka: "Implementation engineer, timing engineer, synthesis engineer",
          does: "Synthesizes RTL to gates, writes SDC constraints, runs static timing analysis across corners, checks equivalence between RTL and netlist, and drives timing fixes (ECOs) until the design meets frequency.",
          start: ["D01", "D02", "D05"],
          skills: [
            ["CMOS gate delay and power", "y", "{D02}: inverter delay in ngspice, dynamic and static power"],
            ["Logic synthesis: Liberty, technology mapping, optimisation", "p", "{D05} synthesizes adders and multipliers in Yosys; Liberty, mapping and optimisation in {D15}"],
            ["SDC constraints: clocks, IO delays, exceptions", "p", "create_clock and timing reports in {F01}; full SDC in {D15}, generated clocks and IO delays in {F03}"],
            ["STA: setup/hold, slack, skew, false and multicycle paths", "p", "Setup/hold basics in {D01}; critical-path and Fmax reports in {F01}; full STA in {D16}"],
            ["OCV, derates, corners, CRPR", "n", "{D16}: OpenSTA on the RV32I core, fix a failing path at the slow corner"],
            ["Logical equivalence checking (LEC)", "n", "{D15}: eqy equivalence between RTL and netlist"],
            ["Timing ECOs", "n", "{D16} lab: fix a failing path; {D20} sign-off at three corners"],
            ["Power analysis", "p", "Dynamic and static power in {D02}; sign-off power in {D20}"],
            ["Tcl scripting for EDA tools", "y", "{D02} (Tcl basics), {F01} (Tcl build script; SDC and XDC are Tcl)"]
          ]
        },
        {
          id: "pd", title: "Physical design engineer",
          aka: "PD engineer, place-and-route engineer, backend engineer",
          does: "Takes the gate-level netlist to GDSII: floorplan, power grid, placement, clock tree, routing, then closes DRC, LVS, timing, IR drop and signal integrity for tape-out. The second-largest fresher role after DV.",
          start: ["D02", "D15", "D16"],
          skills: [
            ["CMOS fundamentals, delay and power", "y", "{D02}: MOSFET operation, inverter, NAND/NOR, propagation delay, power"],
            ["Open-source RTL-to-GDS tools set up and running", "p", "The <a href='install.html'>Install page</a> sets up OpenROAD, OpenLane, Magic, KLayout and Netgen with smoke tests; the full flow runs in {D18}–{D20}"],
            ["Floorplanning, macro placement, power planning, IR drop", "n", "{D18}: OpenROAD floorplan with an SRAM macro, PDNSim IR report"],
            ["Placement and clock tree synthesis", "n", "{D19}: placement, congestion, CTS, skew and insertion delay"],
            ["Routing, DRC, LVS, antenna, crosstalk", "n", "{D20}: full OpenLane run, DRC/LVS clean"],
            ["Parasitic extraction (SPEF), sign-off timing and power", "n", "{D20}: timing at three corners"],
            ["Low-power implementation: multi-Vt, power gating", "n", "{D21}"],
            ["Advanced nodes: FinFET, double patterning", "n", "{D21}: same design on SKY130 and ASAP7; FinFET devices in {A20}"],
            ["Tcl and Python flow automation", "y", "{D02}; flow-automation scripts as project D13"],
            ["Tape-out experience", "p", "Free and low-cost shuttles on the <a href='shuttles.html'>Shuttles page</a>; full-chip RTL-to-GDS of the SoC as project D10"]
          ]
        },
        {
          id: "dft", title: "DFT engineer",
          aka: "Design-for-test engineer, scan/ATPG engineer, MBIST engineer",
          does: "Makes the chip testable after manufacture: inserts scan chains, generates ATPG patterns, adds memory BIST and JTAG, and checks fault coverage and test-mode timing.",
          start: ["D01", "D03", "D06"],
          skills: [
            ["Sequential logic and flip-flop timing", "y", "{D01}, {D03}"],
            ["Memories (the targets of MBIST)", "y", "{D06}: SRAM and register files"],
            ["Fault models: stuck-at, transition", "n", "{D17}"],
            ["Scan insertion, ATPG, fault coverage", "n", "{D17}: scan insertion and ATPG with Fault, coverage report"],
            ["MBIST", "n", "{D17}"],
            ["JTAG and boundary scan", "p", "TAP, IR/DR scans and a JTAG TAP in RTL in {F04}; boundary scan for test in {D17}"],
            ["Gate-level simulation of test patterns", "n", "{D15}: GLS with SDF"],
            ["Test-mode timing (shift and capture)", "n", "{D16}: STA across modes and corners"],
            ["Tester (ATE) pattern formats: STIL, WGL", "n", "{D17}: ATPG patterns exported as STIL; pattern count and test time"]
          ]
        },
        {
          id: "psv", title: "Post-silicon validation and CAD engineer",
          aka: "Silicon validation engineer, bring-up engineer, CAD/flow engineer",
          does: "Validation engineers bring up the first silicon on a board, program registers, run tests on lab equipment and find bugs that escaped verification. CAD engineers build the scripts, flows and regression systems every other team uses.",
          start: ["D02", "D07", "F01"],
          skills: [
            ["Linux, Make, Git", "y", "{D02}"],
            ["Python, Tcl and Perl automation", "y", "{D02}; {F01} report and map scripts"],
            ["Regression infrastructure", "p", "{D02} regression runner; regression in CI in {F10}"],
            ["Board bring-up, JTAG debug", "y", "Clock, reset and UART bring-up order in {F01}; JTAG, RISC-V debug and an OpenOCD configuration in {D09}; debug cores on a board in {F04}"],
            ["Register programming and embedded C", "p", "{D07} runs C on a RISC-V core; soft-processor systems in {F06}"],
            ["Serial protocols: UART, SPI, I2C", "y", "{D09}: UART and SPI built and tested, I2C with ACK, stretching and arbitration; UART in {F01}; I2C IP in {F05}"],
            ["Oscilloscope and logic-analyzer debug", "p", "{F04}: sample rate, bandwidth, probes and sigrok decoding, simulated"],
            ["Knowledge of the full EDA flow", "p", "Open flow end to end in {F01}; ASIC flow in {D15}–{D20}"]
          ]
        }
      ]
    },
    {
      id: "analog", title: "Analog VLSI roles", short: "Analog", track: "analog",
      intro: "Analog and mixed-signal teams at TI, ADI, Qualcomm, Infineon, NXP, Renesas, Microchip, onsemi, Micron and Samsung, and at design-services firms, hire into the six roles below. Every role needs the same core (devices, amplifiers, mirrors, differential pairs, frequency response, feedback), which is what the open modules A01–A09 teach; A10 to A12 put it together into op-amps, references and regulators. The specialist blocks follow in A13–A16, layout and sign-off in A17–A20, and behavioural modelling and mixed-signal verification in A21.",
      roles: [
        {
          id: "acd", title: "Analog / mixed-signal circuit design engineer",
          aka: "Analog design engineer, AMS design engineer, analog IC designer",
          does: "Designs transistor-level blocks (amplifiers, references, comparators, bias circuits) to a specification, simulates them across process, voltage and temperature, and hands them to layout with clear constraints.",
          start: ["A01", "A02", "A05", "A07"],
          skills: [
            ["Circuit analysis, Laplace, poles and zeros, Bode plots", "y", "{A01}: RC, RL and RLC step and AC response, 46 checks against hand analysis"],
            ["MOSFET operation and small-signal model (gm, ro, gmb)", "y", "{A02}: regions, square law, channel-length modulation, body effect, subthreshold"],
            ["Single-stage amplifiers and gm/Id sizing", "y", "{A05}: CS, CG, source follower, cascode, gm/Id sweep"],
            ["Current mirrors and biasing", "y", "{A06}: simple, cascode, wide-swing, Wilson, beta-multiplier"],
            ["Differential pairs and OTAs", "y", "{A07}: active load, 5-transistor OTA, CMRR, offset"],
            ["Frequency response and noise", "y", "{A08}: Miller effect, poles by inspection, thermal and flicker noise, noise figure"],
            ["Feedback, stability and compensation", "y", "{A09}: loop gain, phase margin, Miller compensation, pole splitting, RHP zero"],
            ["Op-amp specifications (GBW, slew, PSRR, CMRR, offset)", "y", "{A03}: measured in ngspice"],
            ["Op-amp design to a spec: two-stage, folded cascode, CMFB", "y", "{A10}: design-to-spec procedure, two-stage Miller, telescopic and folded cascode, CMFB, output stages; projects A2 and A3"],
            ["Bandgap references", "y", "{A11}: PTAT/CTAT, self-biased bandgap with start-up, -40 to 125 °C drift, curvature, PSRR"],
            ["Comparators and switched capacitors", "y", "{A13}: StrongARM latch, bootstrapped sample-and-hold, SC integrators"],
            ["SPICE simulation (ngspice; Spectre/HSPICE in industry)", "p", "ngspice in every lab {A01}–{A10}; mapping to Spectre and HSPICE in {A19}"],
            ["Schematic entry (Xschem; Virtuoso in industry)", "p", "Xschem test bench in {A01}; Virtuoso equivalents in {A19}"],
            ["PVT corners and Monte Carlo mismatch", "p", "Mismatch and offset introduced in {A04} and {A07}; full corner and Monte Carlo runs in {A19}"],
            ["Simulation scripting (Python; SKILL/OCEAN in industry)", "p", "{A04}: Python script generates and runs a 10-netlist sweep; OCEAN/SKILL beside Python in {A19}"],
            ["Behavioural modelling: Verilog-A, real-number models", "p", "{A03} uses a behavioural op-amp model in ngspice; Verilog-A and real-number models in {A21}"]
          ]
        },
        {
          id: "layout", title: "Analog layout engineer",
          aka: "Analog/custom layout engineer, mask design engineer",
          does: "Draws the transistor-level layout of analog blocks with matching, shielding and reliability in mind, then cleans DRC and LVS and supports post-layout simulation. Many freshers enter analog through layout.",
          start: ["A02", "A06", "A07"],
          skills: [
            ["CMOS cross-section and devices", "y", "{A02}: PN junction, CMOS cross-section, MOSFET regions"],
            ["Why matching matters (mirrors, differential pairs)", "y", "{A06} (matching), {A07} (offset, CMRR)"],
            ["Layout tools set up (Magic, KLayout, Netgen; Virtuoso and Calibre in industry)", "p", "The <a href='install.html'>Install page</a> sets up Magic, KLayout and Netgen with smoke tests; layout work starts in {A17}"],
            ["Layout flow, floorplanning, placement", "n", "{A17}"],
            ["Matching techniques: common centroid, interdigitation, dummies, guard rings", "n", "{A17}: common-centroid differential pair and mirror in Magic"],
            ["Routing, shielding, electromigration, IR drop", "n", "{A18}"],
            ["Antenna, latch-up and ESD", "n", "{A18}"],
            ["DRC and LVS debugging", "n", "{A18}: op-amp layout, DRC and LVS clean"],
            ["Parasitic extraction and post-layout simulation", "n", "{A19}"],
            ["FinFET layout effects, multi-patterning", "n", "{A20}"],
            ["Layout portfolio", "n", "Project A11 · analog layout portfolio"]
          ]
        },
        {
          id: "adc", title: "Data converter (ADC/DAC) designer",
          aka: "Data-converter design engineer, ADC design engineer, mixed-signal designer",
          does: "Designs ADCs and DACs (SAR, pipeline, sigma-delta, current-steering) together with their comparators, sampling switches, references and calibration logic, and measures them with FFT-based tests.",
          start: ["A04", "A07", "A08"],
          skills: [
            ["Switches, charge injection, non-overlapping clocks", "y", "{A04}"],
            ["Latches and digital logic for converters", "p", "{A04} (latches, inverter as amplifier), {D01}; SAR logic in {A14}"],
            ["OTAs for switched-capacitor circuits", "y", "{A07} (5-transistor OTA); {A10} (telescopic and folded cascode, fully differential with CMFB)"],
            ["Noise analysis", "y", "{A08}: thermal, flicker and input-referred noise"],
            ["Comparators: StrongARM latch, offset, kickback", "y", "{A13}: decision time, Monte Carlo offset, kickback"],
            ["Sampling, kT/C noise, bootstrapped switches", "y", "{A13}: NMOS vs bootstrapped sample-and-hold, FFT"],
            ["DAC and Nyquist ADC architectures: SAR, flash, pipeline", "y", "{A14}: 8-bit capacitive DAC, SAR logic; project A6 · 8-bit SAR ADC"],
            ["INL, DNL, SNDR, ENOB, SFDR and FFT testing in Python", "y", "{A14}: FFT-based ENOB in Python"],
            ["Sigma-delta modulators and decimation", "y", "{A15}; project A7"]
          ]
        },
        {
          id: "pll", title: "PLL, high-speed I/O and RF designer",
          aka: "PLL/clocking designer, SerDes/PHY designer, RFIC designer",
          does: "Designs clock generators (PLLs, VCOs), high-speed transceivers (SerDes for PCIe, USB, Ethernet, MIPI) and RF front ends (LNAs, mixers), where noise, jitter and loop dynamics set the specifications.",
          start: ["A08", "A09"],
          skills: [
            ["High-frequency device models, fT", "y", "{A08}"],
            ["Noise analysis", "y", "{A08}"],
            ["Feedback loop dynamics and stability", "y", "{A09}: the same phase-margin analysis sets PLL loop stability"],
            ["Ring and LC VCOs, phase noise", "y", "{A16}: ring VCO tuning curve, phase noise and jitter"],
            ["PLL: PFD, charge pump, loop filter, lock", "y", "{A16}: charge-pump PLL lock and step response in ngspice; project A8 · charge-pump PLL with ring VCO"],
            ["SerDes: CTLE, CDR, eye diagrams, jitter", "y", "{A16}: CTLE frequency response, eye diagram and bang-bang CDR; project A10"],
            ["PHY standards: PCIe, USB, Ethernet, MIPI", "y", "{A16}; digital side of PCIe and Ethernet in {D14}"],
            ["RF front ends: LNA basics", "y", "{A16}; project A9 · 2.4 GHz LNA and LC VCO on IHP SG13G2"],
            ["Electromagnetic simulation of inductors and lines", "y", "{A16}: spiral inductor L, R and Q by PEEC, the method of FastHenry; openEMS as a lab task"]
          ]
        },
        {
          id: "pmic", title: "Power management (PMIC) designer",
          aka: "Power management IC designer, LDO/DC-DC designer",
          does: "Designs voltage regulators (LDOs, DC-DC converters), references and protection circuits that power every chip, where loop stability, efficiency and reliability matter most.",
          start: ["A02", "A06", "A09"],
          skills: [
            ["Diodes and rectifiers", "y", "{A02}: diode models, rectifiers, limiters, doublers"],
            ["Biasing and current references", "y", "{A06}: beta-multiplier and cascode sources"],
            ["Loop stability and compensation", "y", "{A09}"],
            ["Error amplifiers", "y", "{A03} (op-amp specs), {A07} (OTA); full op-amp design in {A10}"],
            ["Bandgap references", "y", "{A11}; project A4"],
            ["LDO: line/load regulation, PSRR, dropout", "y", "{A12}: PMOS LDO with loop stability, load step, PSRR and dropout in ngspice; project A5"],
            ["DC-DC (buck) converter basics", "y", "{A12}: duty cycle, ripple, CCM/DCM, conduction losses"],
            ["Reliability: electromigration, ESD, latch-up", "n", "{A18}"]
          ]
        },
        {
          id: "ams", title: "AMS verification and characterisation engineer",
          aka: "AMS verification engineer, analog characterisation engineer, analog validation engineer",
          does: "Checks that analog blocks meet their specifications across corners and mismatch, automates large simulation sets, verifies analog and digital together, and on silicon measures the real chip against simulation.",
          start: ["A01", "A03", "A04"],
          skills: [
            ["SPICE test benches with automated pass/fail checks", "y", "Every lab {A01}–{A10} ends with a script that checks results against hand analysis"],
            ["Measuring op-amp and amplifier specifications", "y", "{A03} (gain error, bandwidth, offset, slew), {A05}–{A10}"],
            ["Simulation automation in Python", "p", "{A04}: 10-netlist sweep generated and run from Python; automated characterisation in {A19}"],
            ["PVT corners and Monte Carlo", "n", "{A19}: extracted op-amp across five corners"],
            ["Schematic vs post-layout comparison", "n", "{A19}"],
            ["Digital and scripting basics for mixed-signal checks", "y", "{A04}: CMOS logic, latches, Linux and Git"],
            ["Mixed-signal co-simulation, Verilog-A / real-number models, UVM-AMS", "n", "{A21}: SAR ADC co-simulated with its Verilog logic, UVM-AMS concepts; digital verification side in {D10}–{D13}"]
          ]
        }
      ]
    },
    {
      id: "rf", title: "RF engineering roles", short: "RF", track: "rf",
      intro: "RF engineers work on everything between the antenna and the data converters: matching networks, amplifiers, filters, mixers and oscillators, and the boards and test benches around them. Chip companies (Qualcomm, MediaTek, Samsung, Intel, NXP, Infineon, Analog Devices), telecom and network firms (Ericsson, Nokia, Tejas Networks), test-equipment makers (Keysight, Rohde &amp; Schwarz) and defence and space labs (BEL, DRDO, ISRO) hire into the four roles below. The ten-step roadmap on the <a href='rf.html'>RF engineering page</a> (R1–R10) gives the theory and the open-source tools for each skill; the analog modules supply the circuit core. RF has no lab track in the syllabus yet, so skills that need RF hands-on work or bench equipment are marked as gaps.",
      roles: [
        {
          id: "rfd", title: "RF design engineer",
          aka: "RF hardware design engineer, RF circuit designer, microwave design engineer, RFIC design engineer",
          does: "Designs the circuits between the antenna and the baseband: matching networks, low-noise and power amplifiers, filters, mixers and oscillators, on a PCB or on chip. Simulates them with S-parameters, harmonic balance and EM tools, lays them out with controlled impedance, and measures the prototype against the simulation.",
          start: ["A01", "A08", "R2", "R3"],
          skills: [
            ["Circuit analysis, resonance and Q", "y", "{A01}: RLC step and AC response; resonance, Q and bandwidth recapped in {R1}"],
            ["Transistor small-signal models and fT", "y", "{A02} (small-signal model), {A08} (high-frequency model, fT)"],
            ["Noise and noise figure", "y", "{A08}: thermal and flicker noise, noise figure; cascaded noise figure in {R5}"],
            ["Stability: feedback, Rollett K and μ factors", "p", "{A09}: loop gain and phase margin; amplifier stability from S-parameters in {R9}"],
            ["Transmission lines, reflection coefficient, VSWR, S-parameters", "p", "{R2}: theory and equations; no RF lab yet"],
            ["Smith chart and impedance matching (L, π, stub, quarter-wave)", "p", "{R3}: L-network matching simulation on a live Smith chart; bench tuning still a gap"],
            ["LNA design: input match, gain and noise trade-off", "p", "{R4} primer; LNA on chip in {A16}, project A9 · 2.4 GHz LNA on IHP SG13G2"],
            ["Power amplifiers: classes, P1dB, PAE, load-pull", "g", "{R4} primer only; no PA lab in the syllabus yet"],
            ["Filters, mixers, VCOs and phase noise", "p", "{R4} primer; VCOs and phase noise in {A16}"],
            ["Linear, harmonic-balance and EM simulation (ADS, AWR, HFSS in industry)", "p", "{R6}: Qucs-S, openEMS and scikit-rf workflow; spiral-inductor EM in {A16}"],
            ["RF PCB layout: controlled impedance, stack-up, grounding", "p", "{R7}: microstrip calculator and layout rules; a KiCad RF board lab is still a gap"],
            ["Measuring a prototype on a VNA", "g", "{R8} explains the method; needs a NanoVNA lab"]
          ]
        },
        {
          id: "rft", title: "RF test and validation engineer",
          aka: "RF test engineer, RF validation engineer, RF characterisation engineer, compliance test engineer",
          does: "Measures RF boards and chips on the bench and in production: calibrates and runs a VNA, spectrum analyser, signal generator and power meter, automates the tests with SCPI and Python, checks the results against the specification and the standard, and writes the reports that decide whether a design ships.",
          start: ["D02", "R2", "R8"],
          skills: [
            ["dB, dBm and power arithmetic", "p", "{R1} and {R2}; worked numbers in the {R5} cascade simulation"],
            ["S-parameters and Touchstone files", "p", "{R2} (S-parameters), {R6} (reading .s2p files with scikit-rf)"],
            ["VNA calibration (SOLT) and S11/S21 measurement", "g", "{R8} explains it; a NanoVNA lab is not in the syllabus yet"],
            ["Spectrum analyser: RBW, noise floor, harmonics, spurs, ACLR", "g", "{R8} primer only"],
            ["Noise-figure measurement (Y-factor)", "p", "Noise figure in {A08}; the Y-factor method in {R8}"],
            ["Modulation quality: EVM, constellation", "g", "{R8} primer; SDR receiver project in {R10}"],
            ["Test automation: Python, SCPI, PyVISA", "p", "Python, Linux and Git in {D02}; SCPI and PyVISA in {R8}"],
            ["Standards and compliance tests (3GPP, Wi-Fi, BLE; WPC, ETSI, FCC)", "g", "{R8} overview only"],
            ["Systematic debugging and root cause", "p", "{R9}: a debug method and the common RF failures"],
            ["Test reports and data analysis", "p", "Every lab ends with a README of results; Python data handling in {D02}"]
          ]
        },
        {
          id: "rfa", title: "RF application engineer",
          aka: "Field application engineer (RF), RF product engineer, customer applications engineer",
          does: "The technical link between an RF product company (chips, modules or test equipment) and its customers: builds reference designs and evaluation boards, helps customers tune matching networks and pass certification, debugs their boards, writes application notes and gives training.",
          start: ["A01", "R3", "R7"],
          skills: [
            ["Reading RF datasheets: gain, NF, P1dB, IP3, ACLR", "p", "{R4} (component specifications), {R5} (how they combine in a chain)"],
            ["Tuning matching networks on customer boards", "p", "{R3}: matching simulation; tuning on the bench needs a VNA ({R8})"],
            ["RF PCB design reviews", "p", "{R7}: stack-up, controlled impedance, grounding and layout checklist"],
            ["Antenna basics and matching", "p", "{R4} primer; patch-antenna project in {R10}"],
            ["Bench debugging of customer boards", "p", "{R9}"],
            ["Wireless standards: Wi-Fi, BLE, LTE/5G NR, LoRa, GNSS", "g", "{R5} overview only"],
            ["Simulation to support customers (Qucs-S; ADS in industry)", "p", "{R6}"],
            ["Application notes and training material", "p", "Lab README deliverables; design and test reports in {F11}"],
            ["Customer communication and presentations", "g", "Not course content; practised by presenting an {R10} project"]
          ]
        },
        {
          id: "rfs", title: "RF systems engineer",
          aka: "RF system architect, wireless systems engineer, radio systems engineer",
          does: "Decides what the radio must do before anyone designs a circuit: chooses the architecture (superheterodyne, zero-IF, low-IF), plans the frequencies, writes the link budget and the gain, noise and linearity budget for every block, and checks the result against the standard (3GPP, Wi-Fi, BLE, radar or satellite links).",
          start: ["A08", "R2", "R5"],
          skills: [
            ["Link budget: Friis transmission, path loss, fade margin", "p", "{R5}"],
            ["Cascaded noise figure, gain and IIP3; sensitivity and dynamic range", "p", "{R5}: receiver cascade simulation"],
            ["Receiver and transmitter architectures", "p", "{R5}"],
            ["Frequency planning: images, spurs, LO leakage", "p", "{R4} (mixers), {R5} (architectures)"],
            ["Phase noise and PLL synthesisers", "n", "{A16}: VCOs, phase noise, charge-pump PLL; project A8"],
            ["Data converters in the radio: ADC SNR and ENOB", "y", "{A14}, {A15}"],
            ["Digital communication: modulation, EVM, BER", "g", "Not in the syllabus yet; SDR receiver project in {R10}"],
            ["System modelling in Python (MATLAB in industry)", "p", "Python in {D02}; scikit-rf in {R6}; the cascade model in {R5}"],
            ["Standards: 3GPP NR, Wi-Fi, BLE, GNSS, radar", "g", "{R5} overview only"],
            ["Requirements documents and verification plans", "p", "Verification plan in {D10}; design documents in {F11}"]
          ]
        }
      ]
    }
  ]
};
