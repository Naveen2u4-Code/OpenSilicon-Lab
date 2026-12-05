/* D03 · FPGA habits and ASIC habits. One snippet at a time: is it fine on both targets,
   fine on an FPGA only, or best avoided on both? The answer explains what each target's
   tools and silicon do with it, and the portable way to write it. */
(function () {
  "use strict";
  var el = UI.el;
  var V = { both: "Fine on both", fpga: "FPGA only", avoid: "Avoid on both" };
  var CARDS = [
    { code: "reg [3:0] q = 4'd5;\nalways @(posedge clk)\n  q <= q + 1'b1;", v: "fpga",
      fpga: "The bitstream loads every flip-flop with its initial value at configuration, so q really starts at 5.",
      asic: "A standard-cell flip-flop has no initial value: silicon powers up at random. Yosys maps this counter to four plain DFF cells and the 5 disappears from the netlist, without a warning. Gate-level simulation starts at X and stays X (X + 1 is X).",
      fix: "Give it a reset: always @(posedge clk or negedge rst_n) if (!rst_n) q <= 4'd5; else q <= q + 1'b1;" },
    { code: "always @(posedge clk)\n  state <= next_state;   // no reset", v: "fpga",
      fpga: "Works: after configuration the global set/reset puts every flop in its initial state (0 here), and the FSM starts in state 0.",
      asic: "The FSM starts in a random state, perhaps an unused encoding it never leaves. Control registers always need a reset in an ASIC.",
      fix: "Reset control registers (FSM state, valid bits, counters that start things) to a safe state; leave pure datapath registers without one." },
    { code: "assign gclk = clk & en;\nalways @(posedge gclk)\n  q <= d;", v: "avoid",
      fpga: "The AND gate's output leaves the dedicated clock network and travels on general routing: large skew, and a glitch on en while clk is high is an extra clock edge. Vendor tools warn about it.",
      asic: "The same glitch problem. ASICs do gate clocks to save power, but with an integrated clock-gating cell (ICG: a latch plus an AND) that cannot glitch, usually inserted by the synthesis tool from an enable.",
      fix: "Write an enable: always @(posedge clk) if (en) q <= d; The FPGA uses the flop's CE pin; the ASIC tool turns it into a mux or an ICG." },
    { code: "always @(posedge clk)\n  if (en) q <= d;", v: "both",
      fpga: "Maps onto the flip-flop's clock-enable pin, free.",
      asic: "A mux in front of the flop, or, for a wide register, a clock-gating cell inserted by synthesis. Either way it is timed and safe.",
      fix: "This is the portable form." },
    { code: "reg [7:0] rom [0:255];\ninitial $readmemh(\"rom.hex\", rom);\nassign y = rom[addr];", v: "fpga",
      fpga: "The contents go into the bitstream: a ROM in LUTs or block RAM.",
      asic: "initial is ignored by ASIC synthesis, so the array is empty logic. A ROM must be a case statement (which synthesises to gates) or a ROM macro from a memory compiler.",
      fix: "For a small table, a function with a case statement, generated from the hex file by a script. For a large one, a memory macro." },
    { code: "reg [31:0] mem [0:4095];\nalways @(posedge clk) begin\n  if (we) mem[wa] <= wd;\n  rd <= mem[ra];\nend", v: "fpga",
      fpga: "Inferred as block RAM: 128 kbit in a few dedicated RAM blocks, no logic used.",
      asic: "Synthesis builds 131,072 flip-flops and a 4096-way read multiplexer: several square millimetres in a 130 nm process, and slow. Memories on a chip are hard macros from a memory compiler (OpenRAM, the PDK's SRAM).",
      fix: "Instantiate a memory macro behind a small wrapper module; keep the behavioural model for simulation." },
    { code: "always @(posedge clk) clk2 <= ~clk2;\nalways @(posedge clk2)\n  q <= d;", v: "avoid",
      fpga: "clk2 is a flop output used as a clock: it runs on general routing, the tools may not time the crossing between clk and clk2, and it costs a global buffer if they do.",
      asic: "Possible, but now there are two clocks: clk2 needs a generated-clock constraint, its own clock tree and care at every path between the domains.",
      fix: "Keep one clock and make a pulse every second cycle: always @(posedge clk) tick <= ~tick; ... if (tick) q <= d; A real second frequency comes from a PLL (FPGA) or a clock generator with proper constraints (ASIC)." },
    { code: "always @(posedge clk or negedge rst_n)\n  if (!rst_n) {r, m} <= 2'b00;\n  else        {r, m} <= {m, 1'b1};", v: "both",
      fpga: "Fine. (Some FPGA vendors prefer synchronous resets, or none, on datapath registers, because an asynchronous reset can stop a register being packed into a DSP or RAM block.)",
      asic: "The standard reset synchroniser: asynchronous assert, synchronous release. One per clock domain.",
      fix: "Use it once per clock domain, on both targets." },
    { code: "assign bus = oe_a ? a : 8'bz;\nassign bus = oe_b ? b : 8'bz;", v: "avoid",
      fpga: "FPGAs have no internal tristate buffers; the tools turn this into a multiplexer, guessing what you meant. If both enables are on, simulation and hardware disagree.",
      asic: "Internal tristate buses need a keeper, are hard to test and to time, and a short when two drivers are on. Tristates belong at the pads only.",
      fix: "assign bus = oe_a ? a : b;  (an explicit mux, one driver per signal)." },
    { code: "wire [31:0] p = a * b;   // a, b: 16 bits", v: "both",
      fpga: "One DSP block: fast and free, as long as the FPGA has DSP blocks left.",
      asic: "Fine, but it is several thousand gates and one of the longest paths in the block. Pipeline it if timing demands, and count its area.",
      fix: "Same code; budget area and timing for the ASIC." }
  ];

  function init(root) {
    var i = 0, score = 0, answered = {};
    var head = el("div", { class: "simbar" }), card = el("div"), res = el("div");
    var pre = el("pre", { class: "mini", style: "min-height:6.5em" });
    var btns = el("div", { class: "simbar" });
    var nav = el("div", { class: "simbar" });
    var prev = el("button", { type: "button", class: "btn small", text: "← previous" }), next = el("button", { type: "button", class: "btn small", text: "next →" });
    var all = el("button", { type: "button", class: "btn small", text: "show all answers" });
    nav.appendChild(prev); nav.appendChild(next); nav.appendChild(all);
    Object.keys(V).forEach(function (k) {
      var b = el("button", { type: "button", class: "btn small", text: V[k] });
      b.addEventListener("click", function () {
        if (!(i in answered)) { answered[i] = k; if (k === CARDS[i].v) score++; }
        render();
      });
      btns.appendChild(b);
    });
    prev.addEventListener("click", function () { i = (i + CARDS.length - 1) % CARDS.length; render(); });
    next.addEventListener("click", function () { i = (i + 1) % CARDS.length; render(); });
    all.addEventListener("click", function () {
      var h = "<div class='table-scroll'><table class='tt' style='width:100%'><tr><th>code</th><th>verdict</th><th style='text-align:left'>portable way</th></tr>";
      CARDS.forEach(function (c) {
        h += "<tr><td style='text-align:left'><pre class='mini' style='margin:0'>" + esc(c.code) + "</pre></td><td><b>" + V[c.v] + "</b></td><td style='text-align:left;font-family:var(--sans)'>" + esc(c.fix) + "</td></tr>";
      });
      res.innerHTML = h + "</table></div>";
    });
    function esc(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function render() {
      var c = CARDS[i], a = answered[i];
      head.innerHTML = "<span class='muted'>snippet " + (i + 1) + " of " + CARDS.length + " · score " + score + " / " + Object.keys(answered).length + "</span>";
      pre.textContent = c.code;
      btns.querySelectorAll("button").forEach(function (b, k) {
        var key = Object.keys(V)[k];
        b.style.outline = a && key === c.v ? "2px solid var(--ok)" : a === key ? "2px solid var(--warn)" : "";
      });
      res.innerHTML = a ? "<p><b style='color:var(" + (a === c.v ? "--ok" : "--warn") + ")'>" + (a === c.v ? "Right: " : "Not quite: ") + V[c.v] + ".</b></p>" +
        "<div class='twocol'><div><h4>On an FPGA</h4><p>" + c.fpga + "</p></div><div><h4>On an ASIC</h4><p>" + c.asic + "</p></div></div>" +
        "<p><b>Portable way:</b> " + esc(c.fix) + "</p>"
        : "<p class='muted'>Where does this code work as intended? Choose one.</p>";
    }
    card.appendChild(pre);
    root.appendChild(head); root.appendChild(card); root.appendChild(btns); root.appendChild(res); root.appendChild(nav);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="habits"]').forEach(init);
  });
})();
