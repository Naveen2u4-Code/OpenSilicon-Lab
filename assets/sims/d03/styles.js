/* D03 · Four modelling styles of one 2:1 mux (y = sel ? b : a): gate level, dataflow,
   behavioural and switch level. Shows the code, the structure it describes, which parts are
   active for the current inputs, and how each style treats an unknown select. The x results
   and the Yosys results are the ones the D03 lab produces with Icarus Verilog 12 and Yosys 0.33. */
(function () {
  "use strict";
  var el = UI.el;

  // y for sel = x, as Icarus 12 reports it for a, b in 00, 01, 10, 11
  var XSEL = {
    gate: ["0", "x", "x", "x"], dataflow: ["0", "x", "x", "x"],
    behav: ["0", "0", "1", "1"], switch: ["x", "x", "x", "x"]
  };
  var CODE = {
    gate: ["module mux2_gate (", "  input wire a, b, sel, output wire y);", "  wire sel_n, pa, pb;", "  not g0 (sel_n, sel);", "  and g1 (pa, a, sel_n);", "  and g2 (pb, b, sel);", "  or  g3 (y, pa, pb);", "endmodule"],
    dataflow: ["module mux2_dataflow (", "  input wire a, b, sel, output wire y);", "  assign y = (a & ~sel) | (b & sel);", "  <span class='c'>// same thing: assign y = sel ? b : a;</span>", "endmodule"],
    behav: ["module mux2_behav (", "  input wire a, b, sel, output reg y);", "  always @* begin", "    if (sel) y = b;", "    else     y = a;", "  end", "endmodule"],
    "switch": ["module mux2_switch (", "  input wire a, b, sel, output wire y);", "  supply1 vdd;  supply0 gnd;  wire sel_n;", "  pmos p0 (sel_n, vdd, sel);    <span class='c'>// on when sel = 0</span>", "  nmos n0 (sel_n, gnd, sel);    <span class='c'>// on when sel = 1</span>", "  cmos tg_a (y, a, sel_n, sel); <span class='c'>// (out, in, ngate, pgate)</span>", "  cmos tg_b (y, b, sel, sel_n);", "endmodule"]
  };
  var ABOUT = {
    gate: "<b>Gate level</b>: you instantiate the built-in primitives (<code>and</code>, <code>or</code>, <code>not</code>, <code>nand</code>, <code>nor</code>, <code>xor</code>, <code>buf</code>) and wire them by hand. The output comes first in the port list. This is what a synthesized netlist looks like, so you will read it in gate-level simulation (D15).",
    dataflow: "<b>Dataflow</b>: a continuous <code>assign</code> with operators. It describes how data flows through logic without naming gates. Re-evaluated whenever a right-hand-side signal changes.",
    behav: "<b>Behavioural</b>: procedural statements (<code>if</code>, <code>case</code>, loops) inside <code>always</code>. The most abstract style and the one used for almost all RTL. The output must be a <code>reg</code> (or <code>logic</code>).",
    "switch": "<b>Switch level</b>: transistors as ideal switches (<code>nmos</code>, <code>pmos</code>, <code>cmos</code>, <code>tran</code>) with <code>supply1</code>/<code>supply0</code> rails. Used to model custom cells and pass-transistor logic. Simulation only: Yosys and Verilator reject it."
  };
  var SYN = {
    gate: "Yosys: <b>$_MUX_ × 1</b>", dataflow: "Yosys: <b>$_MUX_ × 1</b>", behav: "Yosys: <b>$_MUX_ × 1</b>",
    "switch": "Yosys: <b style='color:#d64545'>ERROR: Module `\\cmos' … is not part of the design</b>. Verilator: <b style='color:#d64545'>Unsupported: Verilog 1995 gate primitive: cmos</b>"
  };

  function v2s(v) { return v === "x" ? "x" : String(v); }
  function NOT(a) { return a === "x" ? "x" : 1 - a; }
  function AND(a, b) { return a === 0 || b === 0 ? 0 : (a === "x" || b === "x" ? "x" : 1); }
  function OR(a, b) { return a === 1 || b === 1 ? 1 : (a === "x" || b === "x" ? "x" : 0); }

  function init(root) {
    var style = "gate", a = 1, b = 0, sel = 0;
    var codeBox = el("pre", { class: "mini vcodepre" });
    var pic = el("div", { class: "gatepic" });
    var about = el("p", { class: "simnote" });
    var tbl = el("div");
    var syn = el("div", { class: "readout" });

    function yOf(st) {
      if (sel === "x") return XSEL[st][a * 2 + b];
      return sel ? b : a;
    }
    function col(v) { return v === 1 ? "var(--ok)" : v === 0 ? "var(--ink-3)" : "#d64545"; }

    function wire(x1, y1, x2, y2, v) { return "<line x1='" + x1 + "' y1='" + y1 + "' x2='" + x2 + "' y2='" + y2 + "' stroke='" + col(v) + "' stroke-width='3'/>"; }
    function txt(x, y, t, anchor) { return "<text x='" + x + "' y='" + y + "' font-family='monospace' font-size='12' fill='var(--ink)'" + (anchor ? " text-anchor='" + anchor + "'" : "") + ">" + t + "</text>"; }
    function gateBox(x, y, label) { return "<rect x='" + x + "' y='" + y + "' width='46' height='34' rx='7' fill='var(--panel)' stroke='var(--ink)' stroke-width='2'/>" + txt(x + 23, y + 21, label, "middle"); }

    function drawGate() {
      var sn = NOT(sel), pa = AND(a, sn), pb = AND(b, sel), y = OR(pa, pb);
      var s = "<svg viewBox='0 0 330 170' width='330'>" + txt(4, 34, "a=" + v2s(a)) + txt(4, 124, "b=" + v2s(b)) + txt(4, 160, "sel=" + v2s(sel));
      // wires
      s += wire(52, 30, 150, 30, a) + wire(52, 120, 150, 120, b);
      s += wire(52, 156, 100, 156, sel) + wire(100, 156, 100, 136, sel) + wire(100, 136, 150, 136, sel);
      s += wire(100, 156, 100, 76, sel) + wire(100, 76, 112, 76, sel);
      s += gateBox(112, 59, "not") ;
      s += wire(158, 76, 166, 76, sn) + wire(166, 76, 166, 46, sn) + wire(166, 46, 176, 46, sn);
      s += wire(150, 30, 176, 30, a) + wire(150, 120, 176, 120, b) + wire(150, 136, 176, 136, sel);
      s += gateBox(176, 21, "and") + gateBox(176, 111, "and");
      s += wire(222, 38, 246, 38, pa) + wire(246, 38, 246, 70, pa) + wire(246, 70, 258, 70, pa);
      s += wire(222, 128, 246, 128, pb) + wire(246, 128, 246, 92, pb) + wire(246, 92, 258, 92, pb);
      s += gateBox(258, 64, "or") + wire(304, 81, 318, 81, y);
      s += txt(112, 106, "sel_n=" + v2s(sn)) + txt(206, 16, "pa=" + v2s(pa)) + txt(206, 160, "pb=" + v2s(pb)) + txt(282, 110, "y=" + v2s(y));
      return s + "</svg>";
    }
    function drawDataflow() {
      var sn = NOT(sel), pa = AND(a, sn), pb = AND(b, sel), y = OR(pa, pb);
      function chip(t, v) { return "<span style='display:inline-block;padding:0 .35rem;border-radius:4px;border:2px solid " + col(v) + "'>" + t + "</span>"; }
      return "<div style='font-family:var(--mono);font-size:.9rem;line-height:2.2'>" +
        "y = (" + chip("a", a) + " &amp; " + chip("~sel", sn) + ") | (" + chip("b", b) + " &amp; " + chip("sel", sel) + ")<br>" +
        "&nbsp;&nbsp;= (" + v2s(a) + " &amp; " + v2s(sn) + ") | (" + v2s(b) + " &amp; " + v2s(sel) + ")<br>" +
        "&nbsp;&nbsp;= " + chip(v2s(pa), pa) + " | " + chip(v2s(pb), pb) + " = " + chip(v2s(y), y) + "</div>" +
        "<p class='simnote'>Operators on x follow the truth tables with x: <code>0 &amp; x = 0</code>, <code>1 | x = 1</code>, anything else with x gives x.</p>";
    }
    function drawBehav() {
      var take = sel === "x" ? "else" : sel ? "if" : "else";
      function line(t, on) { return "<div style='white-space:pre;padding:.15rem .4rem;border-radius:4px;" + (on ? "background:#f5c451;color:#111" : "opacity:.55") + "'>" + t + "</div>"; }
      return "<div style='font-family:var(--mono);font-size:.9rem'>" +
        line("if (sel)  <span>sel = " + v2s(sel) + (sel === "x" ? ": not true, so…" : "") + "</span>", take === "if") +
        line("  y = b;   <span>→ " + v2s(b) + "</span>", take === "if") +
        line("else", take === "else") +
        line("  y = a;   <span>→ " + v2s(a) + "</span>", take === "else") + "</div>" +
        (sel === "x" ? "<p class='simnote' style='color:#d64545'><b>X-optimism</b>: <code>if (x)</code> is treated as false, so the simulator picks the else branch and shows a clean value. Real hardware could output either. This can hide a missing reset in RTL simulation; gate-level simulation (D15) shows the x.</p>" : "");
    }
    function drawSwitch() {
      var sn = sel === "x" ? "x" : 1 - sel;
      function on(gateN, gateP) { // transmission gate: nmos on when ngate=1, pmos on when pgate=0
        if (gateN === "x" || gateP === "x") return "x";
        return gateN === 1 || gateP === 0 ? 1 : 0;
      }
      var ta = on(sn, sel), tb = on(sel, sn), y = yOf("switch");
      function tg(x, yy, st, label) {
        var c = st === 1 ? "var(--ok)" : st === 0 ? "var(--ink-3)" : "#d64545";
        return "<rect x='" + x + "' y='" + yy + "' width='70' height='34' rx='7' fill='var(--panel)' stroke='" + c + "' stroke-width='" + (st === 1 ? 3 : 2) + "'" + (st === 0 ? " stroke-dasharray='5 4'" : "") + "/>" +
          txt(x + 35, yy + 15, label, "middle") + txt(x + 35, yy + 29, st === 1 ? "ON" : st === 0 ? "off" : "?", "middle");
      }
      var s = "<svg viewBox='0 0 330 170' width='330'>";
      s += txt(4, 34, "a=" + v2s(a)) + txt(4, 104, "b=" + v2s(b));
      s += wire(40, 30, 120, 30, a) + wire(40, 100, 120, 100, b);
      s += tg(120, 13, ta, "tg_a") + tg(120, 83, tb, "tg_b");
      s += wire(190, 30, 230, 30, ta === 1 ? a : "x") + wire(190, 100, 230, 100, tb === 1 ? b : "x");
      s += wire(230, 30, 230, 100, y) + wire(230, 65, 290, 65, y) + txt(296, 69, "y=" + v2s(y));
      // inverter from two transistors
      s += txt(4, 150, "sel=" + v2s(sel) + "  → pmos p0 " + (sel === 0 ? "ON" : sel === 1 ? "off" : "?") + ", nmos n0 " + (sel === 1 ? "ON" : sel === 0 ? "off" : "?") + "  → sel_n=" + v2s(sn));
      return s + "</svg><p class='simnote'>A transmission gate is an nmos and a pmos in parallel; it conducts when its nmos gate is 1 and its pmos gate is 0. Exactly one of the two is on, so y is connected to a or b. " +
        (sel === "x" ? "With sel = x both switches are in an unknown state, and Icarus resolves y to x for every a, b, even a = b." : "") + "</p>";
    }

    function draw() {
      codeBox.innerHTML = CODE[style].map(function (l) { return "<span>" + l + "</span>"; }).join("\n");
      pic.innerHTML = style === "gate" ? drawGate() : style === "dataflow" ? drawDataflow() : style === "behav" ? drawBehav() : drawSwitch();
      about.innerHTML = ABOUT[style];
      syn.innerHTML = "<span>" + SYN[style] + "</span>";
      var rows = "<tr><th>Style</th><th>y</th><th>Synthesizable</th></tr>";
      [["gate", "Gate level"], ["dataflow", "Dataflow"], ["behav", "Behavioural"], ["switch", "Switch level"]].forEach(function (r) {
        var y = yOf(r[0]);
        rows += "<tr class='" + (r[0] === style ? "cur" : "") + "'><td>" + r[1] + "</td><td style='color:" + (y === "x" ? "#d64545" : "inherit") + "'><b>" + y + "</b></td><td>" + (r[0] === "switch" ? "no" : "yes, 1 mux cell") + "</td></tr>";
      });
      tbl.innerHTML = "<table class='tt'>" + rows + "</table>";
    }

    var styleSeg = UI.seg([["gate", "Gate level"], ["dataflow", "Dataflow"], ["behav", "Behavioural"], ["switch", "Switch level"]], style, function (v) { style = v; draw(); });
    var selSeg = UI.seg([["0", "sel = 0"], ["1", "sel = 1"], ["x", "sel = x"]], "0", function (v) { sel = v === "x" ? "x" : +v; draw(); });
    root.appendChild(el("div", { class: "simbar" }, [styleSeg]));
    root.appendChild(el("div", { class: "simbar" }, [el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Inputs" }),
      UI.bit({ label: "a", value: a, onchange: function (v) { a = v; draw(); } }),
      UI.bit({ label: "b", value: b, onchange: function (v) { b = v; draw(); } })]), selSeg]));
    root.appendChild(el("div", { class: "twocol" }, [el("div", {}, [codeBox, tbl]), pic]));
    root.appendChild(about);
    root.appendChild(syn);
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="styles"]').forEach(init);
  });
})();
