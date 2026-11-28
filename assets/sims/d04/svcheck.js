/* D04 · What SystemVerilog catches. The same 3-state FSM written in Verilog-2001
   (reg, localparam, always @*) and in SystemVerilog (logic, enum, always_ff,
   always_comb), with four classic mistakes that can be switched on. The messages
   are the real ones from Verilator 5.050 -Wall and Yosys 0.33 on labs/d04/rtl/fsm_mistakes.sv
   and its Verilog-2001 twin. */
(function () {
  "use strict";
  var el = UI.el;

  var BUGS = [
    ["none", "No mistake"],
    ["BUG1", "1 · number into the state"],
    ["BUG2", "2 · no default in comb block"],
    ["BUG3", "3 · two comb blocks drive state_d"],
    ["BUG4", "4 · '=' in the clocked block"]
  ];

  var WHAT = {
    none: "A correct FSM. Both styles synthesize to the same 2 flip-flops and a little logic, and every tool is silent.",
    BUG1: "The DONE branch assigns the number 2'd0 instead of the name IDLE. Here 0 happens to be IDLE, so the design still works, until someone reorders the enum or changes the encoding. With localparams every 2-bit value is legal, so no tool can object. An enum variable only accepts its own labels (or an explicit cast), so Verilator refuses to compile.",
    BUG2: "Without <code>state_d = state;</code> at the top, IDLE with go = 0 and RUN with stop = 0 assign nothing, so state_d must hold its value: a latch. In Verilog, Yosys builds the latch and notes it in a long log. <code>always_comb</code> states your intent (pure logic), so Yosys stops with an error. Verilator's latch check misses this case in both styles: one tool is never enough.",
    BUG3: "A second block also writes state_d. The standard forbids any other process from writing a variable that an <code>always_comb</code> writes, so Verilator reports MULTIDRIVEN. In Verilog it only notices that the second block is incomplete (a latch), not that two blocks fight over one signal.",
    BUG4: "<code>state = state_d</code> in the clocked block. With one flip-flop in the block it even simulates correctly, which is how the habit spreads (D03, section 3). Verilator's BLKSEQ style warning flags it in both styles; <code>always_ff</code> alone does not make it illegal."
  };

  // [verilator, yosys] messages per style and bug
  var MSG = {
    v: {
      none: [[], []],
      BUG1: [[], []],
      BUG2: [[], ["Latch inferred for signal `\\fsm_mistakes.\\state_d' from process `\\fsm_mistakes.$proc$fsm_mistakes.v:20$3': $auto$proc_dlatch.cc:427:proc_dlatch$65"]],
      BUG3: [["%Warning-LATCH: fsm_mistakes.v:37:3: Latch inferred for signal 'fsm_mistakes.state_d' (not all control paths of combinational always assign a value)"],
        ["Latch inferred for signal `\\fsm_mistakes.\\state_d' from process `\\fsm_mistakes.$proc$fsm_mistakes.v:37$4': $auto$proc_dlatch.cc:427:proc_dlatch$39"]],
      BUG4: [["%Warning-BLKSEQ: fsm_mistakes.v:15:23: Blocking assignment '=' in sequential logic process"], []]
    },
    sv: {
      none: [[], []],
      BUG1: [["%Error-ENUMVALUE: rtl/fsm_mistakes.sv:40:33: Implicit conversion to enum 'enum{}fsm_mistakes.state_t' from 'bit[1:0]' (IEEE 1800-2023 6.19.3)"], ["(not reached: Verilator already refused)"]],
      BUG2: [[], ["ERROR: Latch inferred for signal `\\fsm_mistakes.\\state_d' from always_comb process `\\fsm_mistakes.$proc$rtl/fsm_mistakes.sv:0$3'."]],
      BUG3: [["%Warning-MULTIDRIVEN: rtl/fsm_mistakes.sv:49:25: Variable written to in always_comb also written by other process (IEEE 1800-2023 9.2.2.2): 'state_d'",
        "%Warning-LATCH: rtl/fsm_mistakes.sv:49:3: Latch inferred for signal 'fsm_mistakes.state_d' (not all control paths of combinational always assign a value)"],
        ["ERROR: Latch inferred for signal `\\fsm_mistakes.\\state_d' from always_comb process `\\fsm_mistakes.$proc$rtl/fsm_mistakes.sv:0$4'."]],
      BUG4: [["%Warning-BLKSEQ: rtl/fsm_mistakes.sv:27:23: Blocking assignment '=' in sequential logic process"], []]
    }
  };

  function code(style, bug) {
    var sv = style === "sv", L = [];
    function ln(t, mark) { L.push(mark ? "<span class='hlline'>" + t + "</span>" : t); }
    if (sv) {
      ln("typedef enum logic [1:0] {IDLE, RUN, DONE} state_t;");
      ln("state_t state, state_d;");
      ln("");
      ln("always_ff @(posedge clk or negedge rst_n)");
    } else {
      ln("localparam [1:0] IDLE = 2'd0, RUN = 2'd1, DONE = 2'd2;");
      ln("reg [1:0] state, state_d;");
      ln("");
      ln("always @(posedge clk or negedge rst_n)");
    }
    ln("  if (!rst_n) state &lt;= IDLE;");
    ln(bug === "BUG4" ? "  else        state =  state_d;" : "  else        state &lt;= state_d;", bug === "BUG4");
    ln("");
    ln(sv ? "always_comb begin" : "always @* begin");
    if (bug === "BUG2") ln("  <span class='c'>// (no default assignment)</span>", true);
    else ln("  state_d = state;");
    ln("  " + (sv ? "unique case" : "case") + " (state)");
    ln("    IDLE: if (go)   state_d = RUN;");
    ln("    RUN:  if (stop) state_d = DONE;");
    ln(bug === "BUG1" ? "    DONE:           state_d = 2'd0;" : "    DONE:           state_d = IDLE;", bug === "BUG1");
    ln("    default:        state_d = IDLE;");
    ln("  endcase");
    ln("end");
    if (bug === "BUG3") { ln(""); ln((sv ? "always_comb" : "always @*") + " if (stop) state_d = IDLE;", true); }
    return L.join("\n");
  }

  function init(root) {
    var bug = "BUG1";
    var cols = { v: {}, sv: {} };
    function col(style, title) {
      var c = cols[style];
      c.code = el("pre", { class: "mini vcodepre" });
      c.out = el("div");
      return el("div", { class: "panel svcol" }, [el("div", { class: "eyebrow", text: title }), c.code, c.out]);
    }
    var what = el("div", { class: "verdict warnv" });
    var bugSeg = UI.seg(BUGS, bug, function (v) { bug = v; upd(); });
    root.appendChild(el("div", { class: "simbar" }, [bugSeg]));
    root.appendChild(el("div", { class: "twocol" }, [col("v", "Verilog-2001: reg, localparam, always @*"), col("sv", "SystemVerilog: logic, enum, always_ff, always_comb")]));
    root.appendChild(what);

    function verdict(style) {
      var m = MSG[style][bug], vl = m[0], ys = m[1];
      var err = vl.some(function (x) { return /^%Error/.test(x); }) || ys.some(function (x) { return /^ERROR/.test(x); });
      var warn = vl.length > 0 || ys.length > 0;
      var cls = bug === "none" ? "ok" : err ? "ok" : warn ? "warnv" : "bad";
      var head = bug === "none" ? "Clean." : err ? "Caught: the tools stop." : warn ? "Only a warning or a log line: easy to miss." : "Silent: the mistake goes to silicon.";
      return "<div class='verdict " + cls + "'><b>" + head + "</b></div>" +
        "<div class='eyebrow'>verilator --lint-only -Wall</div><pre class='mini'>" + (vl.length ? vl.join("\n") : "(no message)") + "</pre>" +
        "<div class='eyebrow'>yosys: read_verilog" + (style === "sv" ? " -sv" : "") + "; proc</div><pre class='mini'>" + (ys.length ? ys.join("\n") : "(no message)") + "</pre>";
    }
    function upd() {
      ["v", "sv"].forEach(function (s) { cols[s].code.innerHTML = code(s, bug); cols[s].out.innerHTML = verdict(s); });
      what.innerHTML = WHAT[bug];
    }
    upd();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="svcheck"]').forEach(init);
  });
})();
