/* D00 · Design-flow explorer. Click a step of the spec-to-silicon flow to see what goes in,
   what comes out, the open-source and commercial tools, who does it, and where this course
   teaches it. */
(function () {
  "use strict";
  var el = UI.el;
  var S = [
    { n: "Specification and architecture", d: "front", what: "Decide what the chip must do: features, interfaces, performance, power and area targets. Architects model the design in C, C++ or Python before any RTL exists.", ins: "Product requirements, standards (AXI, PCIe, USB…)", outs: "Specification, block diagram, register map, performance model", open: "Python, C/C++ models, QEMU", com: "SystemC, MATLAB", role: "Architect, system engineer", mod: "D07, D08" },
    { n: "RTL design", d: "front", what: "Describe every block as synthesizable Verilog or SystemVerilog: datapaths, FSMs, FIFOs, bus interfaces. Lint it and check clock-domain crossings.", ins: "Specification, micro-architecture", outs: "RTL (.v/.sv), lint and CDC reports", open: "Verilator lint, Verible, Yosys", com: "SpyGlass, Questa CDC, Ascent Lint", role: "RTL design engineer", mod: "D01–D09" },
    { n: "Functional verification", d: "front", what: "Prove the RTL does what the spec says: testbenches, constrained-random stimulus, assertions, coverage, formal proofs. Usually more engineers than design.", ins: "RTL, specification, verification plan", outs: "Passing regressions, coverage reports, bug reports", open: "Icarus, Verilator, cocotb, pyuvm, SymbiYosys", com: "VCS, Xcelium, Questa, JasperGold", role: "Design verification (DV) engineer", mod: "D10–D14" },
    { n: "Logic synthesis", d: "front", what: "Turn RTL into a netlist of standard cells from the foundry library, meeting the timing constraints (SDC).", ins: "RTL, Liberty (.lib) cell library, SDC constraints", outs: "Gate-level netlist, area/timing/power reports", open: "Yosys + ABC", com: "Design Compiler, Fusion Compiler, Genus", role: "Synthesis engineer", mod: "D15" },
    { n: "DFT insertion", d: "front", what: "Make the chip testable after manufacture: scan chains, memory BIST, JTAG, and ATPG test patterns that find manufacturing defects.", ins: "Netlist", outs: "Scan-inserted netlist, test patterns (STIL/WGL), fault coverage", open: "Fault", com: "Tessent, TestMAX, Modus", role: "DFT engineer", mod: "D17" },
    { n: "Equivalence and pre-layout STA", d: "front", what: "Check that the netlist is logically identical to the RTL, and that every path meets setup and hold before layout starts.", ins: "RTL, netlist, SDC, Liberty", outs: "Equivalence and timing reports", open: "eqy, OpenSTA", com: "Formality, Conformal, PrimeTime, Tempus", role: "STA engineer", mod: "D15, D16" },
    { n: "Floorplan and power plan", d: "back", what: "Set die and core size, place I/Os and hard macros (SRAMs), and build the power grid of rings and straps.", ins: "Netlist, LEF/DEF, PDK, macros", outs: "Floorplan DEF, PDN, IR-drop estimate", open: "OpenROAD, OpenLane 2", com: "ICC2, Innovus", role: "Physical design (PD) engineer", mod: "D18" },
    { n: "Placement", d: "back", what: "Place every standard cell in the rows, minimising wire length and congestion while meeting timing.", ins: "Floorplan", outs: "Placed DEF, congestion and timing reports", open: "OpenROAD (RePlAce, OpenDP)", com: "ICC2, Innovus", role: "PD engineer", mod: "D19" },
    { n: "Clock tree synthesis", d: "back", what: "Build a buffered clock network that reaches every flip-flop with low skew and controlled insertion delay.", ins: "Placed design, clock constraints", outs: "Clock tree, skew and latency reports", open: "OpenROAD (TritonCTS)", com: "ICC2, Innovus", role: "PD / clock engineer", mod: "D19" },
    { n: "Routing", d: "back", what: "Draw the metal wires and vias for every net on the real metal layers, obeying design rules.", ins: "Placed design with clock tree", outs: "Routed DEF, DRC report", open: "OpenROAD (TritonRoute)", com: "ICC2, Innovus", role: "PD engineer", mod: "D20" },
    { n: "Sign-off", d: "back", what: "Final checks with extracted parasitics: timing at all corners, DRC, LVS, antenna, IR drop, electromigration and power.", ins: "Routed layout, SPEF parasitics", outs: "Clean sign-off reports", open: "OpenSTA, Magic, KLayout, Netgen, PDNSim", com: "PrimeTime, StarRC, Calibre, Pegasus, Voltus, RedHawk", role: "STA and physical verification engineers", mod: "D16, D20" },
    { n: "Tape-out", d: "back", what: "Send the final layout (GDSII or OASIS) to the foundry. Open-source designs can go to a shared shuttle run on SKY130, GF180MCU or IHP SG13G2.", ins: "Signed-off GDSII", outs: "Mask set, wafers", open: "KLayout, OpenLane 2", com: "Calibre (mask data prep)", role: "Tape-out / project lead", mod: "Shuttles page" },
    { n: "Fab, package, test, bring-up", d: "post", what: "The foundry makes the wafers; chips are cut, packaged and tested on ATE with the DFT patterns, then brought up on a board and validated against the spec.", ins: "Wafers, test patterns", outs: "Working parts, yield data, errata", open: "OpenOCD, sigrok", com: "ATE (Advantest, Teradyne)", role: "Test, product and post-silicon validation engineers", mod: "D17, F04" }
  ];

  function init(root) {
    var k = 1;
    var chain = el("div", { class: "flowchain" });
    var card = el("div");
    S.forEach(function (s, i) {
      var b = el("button", { type: "button", class: "flowstep " + s.d, text: (i + 1) + ". " + s.n });
      b.addEventListener("click", function () { k = i; draw(); });
      chain.appendChild(b);
    });
    function draw() {
      [].forEach.call(chain.children, function (b, i) { b.setAttribute("aria-pressed", String(i === k)); });
      var s = S[k];
      var dom = s.d === "front" ? "Front end" : s.d === "back" ? "Back end" : "Post-silicon";
      card.innerHTML = "<h4 style='margin:.6rem 0 .3rem'>" + (k + 1) + ". " + s.n + " <span class='flowtag " + s.d + "'>" + dom + "</span></h4><p>" + s.what + "</p>" +
        "<div class='table-scroll'><table><tr><th>In</th><td>" + s.ins + "</td></tr><tr><th>Out</th><td>" + s.outs + "</td></tr>" +
        "<tr><th>Open-source tools</th><td>" + s.open + "</td></tr><tr><th>Commercial tools</th><td>" + s.com + "</td></tr>" +
        "<tr><th>Who does it</th><td>" + s.role + "</td></tr><tr><th>In this course</th><td>" + s.mod + "</td></tr></table></div>";
    }
    var keys = el("p", { class: "simnote", html: "<span class='flowtag front'>Front end</span> logic: what the chip does. <span class='flowtag back'>Back end</span> physical: how it is laid out. <span class='flowtag post'>Post-silicon</span> after the wafers come back." });
    root.appendChild(chain);
    root.appendChild(keys);
    root.appendChild(card);
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="flow"]').forEach(init);
  });
})();
